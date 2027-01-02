import { useState, useEffect, type FormEvent } from "react";
import { Modal, message } from "antd";
import { FiStar } from "react-icons/fi";
import AxiosConfig from "../Context/AxiosConfig";
import { useAuth } from "../Context/AuthContext";
import AboutHead from "../components/AboutHead";
import VisionSection from "../components/VisionSection";
import PageMetadata from "../components/PageMetadata";
import {
  ClientFeedbackSection,
  DirectorMessageSection,
  MeetTheTeamSection,
  OurClientsSection,
  OurJourneySection,
  OurPartnersSection,
} from "../components/AboutSections";
import {
  DEFAULT_ABOUT_SECTIONS,
  DEFAULT_CLIENTS,
  DEFAULT_CLIENTS_RIBBON_SPEED,
  DEFAULT_CLIENT_FEEDBACKS,
  DEFAULT_DIRECTOR_MESSAGE,
  DEFAULT_FEEDBACK_SPEED_MS,
  DEFAULT_HERO_SLIDES,
  DEFAULT_JOURNEY_MILESTONES,
  DEFAULT_JOURNEY_SPEED_MS,
  DEFAULT_PARTNERS,
  DEFAULT_PARTNERS_RIBBON_SPEED,
  DEFAULT_SLIDESHOW_SPEED_MS,
  DEFAULT_TEAM_MEMBERS,
  normalizeAboutCmsPayload,
  type AboutCmsPayload,
  type ClientFeedbackItem,
} from "../../../shared/aboutContentHelpers";
import type { CustomerFeedbackRecord } from "../../../shared/customerFeedbackHelpers";
import { DEFAULT_HERO_THEME } from "../../../shared/heroThemeHelpers";

const INITIAL_CMS_STATE: AboutCmsPayload = {
  slideshowSpeedMs: DEFAULT_SLIDESHOW_SPEED_MS,
  journeySpeedMs: DEFAULT_JOURNEY_SPEED_MS,
  feedbackSpeedMs: DEFAULT_FEEDBACK_SPEED_MS,
  partnersRibbonSpeed: DEFAULT_PARTNERS_RIBBON_SPEED,
  clientsRibbonSpeed: DEFAULT_CLIENTS_RIBBON_SPEED,
  heroSlides: DEFAULT_HERO_SLIDES,
  vision: DEFAULT_ABOUT_SECTIONS.vision,
  mission: DEFAULT_ABOUT_SECTIONS.mission,
  directorMessage: DEFAULT_DIRECTOR_MESSAGE,
  teamMembers: DEFAULT_TEAM_MEMBERS,
  journeyMilestones: DEFAULT_JOURNEY_MILESTONES,
  partners: DEFAULT_PARTNERS,
  clients: DEFAULT_CLIENTS,
  clientFeedbacks: DEFAULT_CLIENT_FEEDBACKS,
  heroTheme: DEFAULT_HERO_THEME,
};

function mapFeedbackRecordToItem(rec: CustomerFeedbackRecord): ClientFeedbackItem {
  return {
    id: `live-fb-${rec.Feed_backId}`,
    clientName: rec.Customer?.Cus_Name || "Valued Client",
    role: rec.Customer?.Cus_Role || "Project Partner",
    company: rec.Customer?.Cus_CompanyName || "Client Commission",
    project: rec.Design?.Design_Name || "Custom Furnish & Glazing",
    rating: rec.Rating || 5,
    comment: rec.Feed_back_comment || "",
    image:
      rec.Feed_Back_Images?.[0] ||
      rec.Customer?.Cus_Avatar ||
      "/assets/about/terrace.jpg",
  };
}

function About() {
  const { user } = useAuth();
  const [cmsData, setCmsData] = useState<AboutCmsPayload>(INITIAL_CMS_STATE);
  const [liveFeedbacks, setLiveFeedbacks] = useState<ClientFeedbackItem[]>([]);
  const [reviewModalOpen, setReviewModalOpen] = useState(false);
  const [submittingReview, setSubmittingReview] = useState(false);

  const [revName, setRevName] = useState(user?.name || "");
  const [revRole, setRevRole] = useState("Architect / Homeowner");
  const [revCompany, setRevCompany] = useState("");
  const [revProject, setRevProject] = useState("");
  const [revRating, setRevRating] = useState(5);
  const [revComment, setRevComment] = useState("");

  useEffect(() => {
    let active = true;
    const loadAboutContent = async () => {
      const [aboutRes, fbRes] = await Promise.allSettled([
        AxiosConfig.get("/about/vision-mission"),
        AxiosConfig.get<{ data?: CustomerFeedbackRecord[] }>("/feedback/allFeedbacks"),
      ]);

      if (!active) return;

      if (aboutRes.status === "fulfilled" && aboutRes.value.data) {
        const rawPayload = aboutRes.value.data?.data ?? aboutRes.value.data;
        const normalized = normalizeAboutCmsPayload(rawPayload, INITIAL_CMS_STATE);
        setCmsData(normalized);
      }

      if (
        fbRes.status === "fulfilled" &&
        Array.isArray(fbRes.value.data?.data) &&
        fbRes.value.data.data.length > 0
      ) {
        setLiveFeedbacks(fbRes.value.data.data.map(mapFeedbackRecordToItem));
      }
    };

    loadAboutContent();
    return () => {
      active = false;
    };
  }, []);

  const mergedFeedbacks = (() => {
    const combined =
      liveFeedbacks.length > 0
        ? [
            ...liveFeedbacks,
            ...cmsData.clientFeedbacks.filter(
              (cf) =>
                !liveFeedbacks.some(
                  (lf) =>
                    lf.id === cf.id ||
                    (lf.clientName.toLowerCase() === cf.clientName.toLowerCase() &&
                      lf.comment.slice(0, 30) === cf.comment.slice(0, 30))
                )
            ),
          ]
        : cmsData.clientFeedbacks;

    const seenIds = new Set<string>();
    return combined.filter((item) => {
      if (seenIds.has(item.id)) return false;
      seenIds.add(item.id);
      return true;
    });
  })();

  const handleReviewSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!revName.trim() || !revComment.trim()) {
      message.warning("Please enter your name and project review.");
      return;
    }
    setSubmittingReview(true);
    try {
      const res = await AxiosConfig.post<{
        feedback?: CustomerFeedbackRecord;
      }>("/feedback/createFeedback", {
        Customer: {
          Cus_Name: revName.trim(),
          Cus_Role: revRole.trim() || "Client",
          Cus_CompanyName: revCompany.trim() || "Private Residence",
          Cus_Avatar: "/assets/about/director.jpg",
        },
        Rating: revRating,
        Feed_back_comment: revComment.trim(),
        Feed_Back_Images: ["/assets/about/terrace.jpg"],
        Design: {
          Design_Name: revProject.trim() || "Custom Interior & Aluminium Suite",
        },
        showOnHome: true,
      });

      if (res.data?.feedback) {
        setLiveFeedbacks((prev) => [
          mapFeedbackRecordToItem(res.data.feedback!),
          ...prev,
        ]);
      }
      message.success("Thank you! Your client review has been published.");
      setRevComment("");
      setRevProject("");
      setReviewModalOpen(false);
    } catch {
      message.error("Unable to publish review right now. Please try again.");
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <div className="w-full bg-white flex flex-col">
      <PageMetadata
        title="About Us — Engineering Heritage, Vision & Leadership"
        description="Discover Innovista Fabriconix's architectural aluminium craftsmanship, leadership message, engineering team, fabrication milestones, and certified partners."
        canonicalPath="/about"
        ogImage="/assets/about/facade.jpg"
      />
      <AboutHead
        slides={cmsData.heroSlides}
        slideshowSpeedMs={cmsData.slideshowSpeedMs}
        heroTheme={cmsData.heroTheme}
      />
      <VisionSection content={cmsData} />
      <DirectorMessageSection data={cmsData.directorMessage} />
      <MeetTheTeamSection members={cmsData.teamMembers} />
      <OurJourneySection
        milestones={cmsData.journeyMilestones}
        journeySpeedMs={cmsData.journeySpeedMs}
      />
      <OurPartnersSection
        partners={cmsData.partners}
        ribbonSpeed={cmsData.partnersRibbonSpeed}
      />
      <OurClientsSection
        clients={cmsData.clients}
        ribbonSpeed={cmsData.clientsRibbonSpeed}
      />
      <ClientFeedbackSection
        feedbacks={mergedFeedbacks}
        feedbackSpeedMs={cmsData.feedbackSpeedMs}
        onOpenReviewModal={() => setReviewModalOpen(true)}
      />

      {/* Submit Client Review Modal -> POST /feedback/createFeedback */}
      <Modal
        open={reviewModalOpen}
        onCancel={() => setReviewModalOpen(false)}
        footer={null}
        centered
        title={
          <span className="text-base font-extrabold uppercase tracking-[0.06em] text-neutral-950">
            SHARE YOUR REVIEW
          </span>
        }
      >
        <form onSubmit={handleReviewSubmit} className="space-y-4 pt-2">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-neutral-700 mb-1">
                Your Name *
              </label>
              <input
                type="text"
                required
                value={revName}
                onChange={(e) => setRevName(e.target.value)}
                placeholder="e.g. Nadeesha Wijesinghe"
                className="w-full px-3.5 py-2.5 rounded-none bg-neutral-50 border border-neutral-300 focus:border-neutral-950 focus:bg-white focus:outline-none text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-neutral-700 mb-1">
                Role / Title
              </label>
              <input
                type="text"
                value={revRole}
                onChange={(e) => setRevRole(e.target.value)}
                placeholder="Architect / Homeowner"
                className="w-full px-3.5 py-2.5 rounded-none bg-neutral-50 border border-neutral-300 focus:border-neutral-950 focus:bg-white focus:outline-none text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-neutral-700 mb-1">
                Studio or Company
              </label>
              <input
                type="text"
                value={revCompany}
                onChange={(e) => setRevCompany(e.target.value)}
                placeholder="e.g. Harborline Studio"
                className="w-full px-3.5 py-2.5 rounded-none bg-neutral-50 border border-neutral-300 focus:border-neutral-950 focus:bg-white focus:outline-none text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-neutral-700 mb-1">
                System or Collection
              </label>
              <input
                type="text"
                value={revProject}
                onChange={(e) => setRevProject(e.target.value)}
                placeholder="e.g. Minimalist Slimline Sliding Door"
                className="w-full px-3.5 py-2.5 rounded-none bg-neutral-50 border border-neutral-300 focus:border-neutral-950 focus:bg-white focus:outline-none text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-neutral-700 mb-1.5">
              Rating
            </label>
            <div className="flex items-center gap-1.5">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRevRating(star)}
                  aria-label={`Rate ${star} stars`}
                  className={`p-1.5 rounded-none border-0 bg-transparent cursor-pointer transition-colors ${
                    star <= revRating ? "text-amber-500" : "text-neutral-300"
                  }`}
                >
                  <FiStar className="w-5 h-5 fill-current" />
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-neutral-700 mb-1">
              Your Review *
            </label>
            <textarea
              rows={4}
              required
              value={revComment}
              onChange={(e) => setRevComment(e.target.value)}
              placeholder="Write your review..."
              className="w-full px-3.5 py-2.5 rounded-none bg-neutral-50 border border-neutral-300 focus:border-neutral-950 focus:bg-white focus:outline-none text-sm resize-none"
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setReviewModalOpen(false)}
              className="px-5 py-2.5 rounded-none border border-neutral-900 bg-white hover:bg-neutral-950 hover:text-white text-[11px] font-extrabold uppercase tracking-[0.14em] text-neutral-950 cursor-pointer transition-colors"
            >
              CANCEL
            </button>
            <button
              type="submit"
              disabled={submittingReview}
              className="px-6 py-2.5 rounded-none bg-neutral-950 hover:bg-[#0e4b5d] text-white text-[11px] font-extrabold uppercase tracking-[0.14em] border-0 cursor-pointer disabled:opacity-60 transition-colors"
            >
              {submittingReview ? "PUBLISHING..." : "SUBMIT REVIEW"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default About;
