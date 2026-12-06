import { useState } from "react";
import {
  FiClock,
  FiExternalLink,
  FiMail,
  FiMapPin,
  FiPhone,
} from "react-icons/fi";
import { useSiteSettings } from "../Context/SiteSettingsContext";
import AboutTaglineHeading from "../components/AboutTaglineHeading";
import CallDesk3DButton from "../components/CallDesk3DButton";
import InteractiveContactSection from "../components/InteractiveContactSection";
import PageMetadata from "../components/PageMetadata";
import RequestQuoteModal from "../components/RequestQuoteModal";
import ShowcaseHeroSlideshow from "../components/ShowcaseHeroSlideshow";
import type { HeroSlide } from "../../../shared/aboutContentHelpers";
import { buildOrganizationJsonLd } from "../../../shared/seoMetadataHelpers";
import {
  CONTACT_DEPARTMENTS,
  CONTACT_LOCATIONS,
} from "../../../shared/siteContentHelpers";

const CONTACT_HERO_SLIDES: HeroSlide[] = [
  {
    id: "contact-hero-1",
    headline: "Contact Innovista",
    subheadline: "Sales desks, CAD support, fabrication plant, and showrooms across Sri Lanka.",
    image: "/assets/about/terrace.jpg",
  },
  {
    id: "contact-hero-2",
    headline: "Visit Our Showrooms",
    subheadline: "Inspect full-scale slim sliding doors, acoustic glass, and finishes in person.",
    image: "/assets/products/showroom.jpg",
  },
];

export default function Contact() {
  const { contactSettings } = useSiteSettings();
  const [quoteModalOpen, setQuoteModalOpen] = useState(false);

  return (
    <div className="w-full bg-white flex flex-col">
      <PageMetadata
        title="Contact Innovista Fabriconix – Colombo & Kandy Desks"
        description="Reach Innovista Fabriconix sales, CAD engineering, and fabrication desks. Call, WhatsApp, or visit our Nawala, Kelaniya, and Kandy showrooms."
        canonicalPath="/contact"
        ogImage="/assets/products/showroom.jpg"
        structuredData={buildOrganizationJsonLd({
          url:
            typeof window !== "undefined"
              ? `${window.location.origin}/contact`
              : undefined,
          phone: contactSettings.phone,
          email: contactSettings.email,
          address: contactSettings.address,
          sameAs: [contactSettings.facebookUrl, contactSettings.instagramUrl],
        })}
      />
      <RequestQuoteModal
        open={quoteModalOpen}
        onClose={() => setQuoteModalOpen(false)}
        productName="Showroom Consultation & Measurement"
        defaultInquiryType="Site Measurement Visit"
      />

      <ShowcaseHeroSlideshow
        slides={CONTACT_HERO_SLIDES}
        slideshowSpeedMs={5000}
        pageKey="contact"
        ariaLabel="Contact Innovista locations"
        eyebrowText="Direct Channels"
      />

      {/* Section 1: Department Contact Desks */}
      <section className="w-full bg-white py-10 sm:py-12">
        <div className="w-full max-w-[1640px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10">
          <AboutTaglineHeading
            kicker="Speak With Specialists"
            heading="Department Desks"
            tagline="Call, email, or book a visit directly with the right team."
            align="center"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {CONTACT_DEPARTMENTS.map((dept, idx) => {
              const displayPhone = idx === 0 ? contactSettings.phone : dept.phone;
              const displayEmail = idx === 0 ? contactSettings.email : dept.email;
              return (
                <div
                  key={dept.id}
                  className="rounded-3xl border border-slate-100 bg-[#f6f7f9] p-6 flex flex-col justify-between gap-4 hover:border-[#0e4b5d]/30 hover:bg-white hover:shadow-[0_12px_30px_-10px_rgba(14,75,93,0.12)] transition-all"
                >
                  <div>
                    <h3
                      style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
                      className="text-[16px] font-bold text-slate-900 m-0"
                    >
                      {dept.title}
                    </h3>
                    <p className="mt-1 text-xs text-slate-600 m-0 leading-relaxed">
                      {dept.role}
                    </p>

                    <div className="mt-4 space-y-2 text-xs text-slate-700">
                      <div className="flex items-center gap-2">
                        <span className="silent-ring-beacon relative inline-flex items-center justify-center w-6 h-6 rounded-lg bg-[#0e4b5d]/10 text-[#0e4b5d] shrink-0">
                          <FiPhone className="silent-ring-handset text-xs" />
                        </span>
                        <span className="font-semibold tabular-nums">{displayPhone}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <FiMail className="text-[#0e4b5d] shrink-0 ml-1" />
                        <span className="truncate">{displayEmail}</span>
                      </div>
                      <div className="flex items-center gap-2 text-slate-500">
                        <FiClock className="text-slate-400 shrink-0 ml-1" />
                        <span>{dept.hours}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 pt-3 border-t border-slate-200/70">
                    <CallDesk3DButton
                      phone={displayPhone}
                      departmentTitle={dept.title}
                      className="flex-1"
                    />
                    <a
                      href={`mailto:${displayEmail}`}
                      className="flex-1 min-h-[44px] inline-flex items-center justify-center text-center px-3 py-2 rounded-xl border border-slate-200 bg-white hover:border-[#0e4b5d] hover:text-[#0e4b5d] text-xs font-bold !text-slate-900 no-underline transition-colors"
                    >
                      Email
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Section 2: Physical Locations & Showrooms */}
      <section className="w-full bg-[#f6f7f9] py-12 sm:py-14 border-y border-slate-100">
        <div className="w-full max-w-[1640px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10">
          <AboutTaglineHeading
            kicker="Showrooms & Plant"
            heading="Our Locations"
            tagline="Visit our showrooms or CNC manufacturing hub."
            align="center"
          />

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {CONTACT_LOCATIONS.map((loc) => (
              <div
                key={loc.id}
                className="rounded-3xl border border-slate-100 bg-white p-6 flex flex-col justify-between gap-4 shadow-[0_4px_20px_-4px_rgba(15,23,42,0.06)] hover:shadow-[0_12px_30px_-8px_rgba(14,75,93,0.12)] transition-all"
              >
                <div>
                  <span className="inline-block text-[11px] font-bold uppercase tracking-wider text-teal-800">
                    {loc.badge}
                  </span>
                  <h3
                    style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
                    className="mt-1.5 text-lg font-bold text-slate-900 m-0"
                  >
                    {loc.name}
                  </h3>
                  <div className="mt-3 space-y-2 text-xs text-slate-600">
                    <div className="flex items-start gap-2">
                      <FiMapPin className="text-[#c85a32] shrink-0 mt-0.5" />
                      <span>{loc.address}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <FiClock className="text-[#0e4b5d] shrink-0" />
                      <span>{loc.hours}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <FiPhone className="text-[#0e4b5d] shrink-0" />
                      <span className="font-semibold text-slate-900 tabular-nums">
                        {loc.phone}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 pt-3 border-t border-slate-100">
                  <a
                    href={loc.mapUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:border-[#0e4b5d] text-xs font-semibold !text-slate-900 no-underline transition-colors"
                  >
                    <span>Directions</span>
                    <FiExternalLink className="text-xs" />
                  </a>
                  <button
                    type="button"
                    onClick={() => setQuoteModalOpen(true)}
                    className="flex-1 min-h-[42px] px-3 py-2 rounded-xl bg-[#0e4b5d] hover:bg-[#09323e] border-0 !text-white text-xs font-semibold cursor-pointer transition-colors"
                  >
                    Book Visit
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Section 3: Interactive Get In Touch & Site Visit Scheduler */}
      <section className="w-full bg-white">
        <InteractiveContactSection variant="page" idPrefix="contact-page" />
      </section>
    </div>
  );
}
