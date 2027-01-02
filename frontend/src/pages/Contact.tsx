import { useState } from "react";
import {
  FiClock,
  FiExternalLink,
  FiMail,
  FiMapPin,
  FiPhone,
} from "react-icons/fi";
import { useSiteSettings } from "../Context/SiteSettingsContext";
import InteractiveContactSection from "../components/InteractiveContactSection";
import PageMetadata from "../components/PageMetadata";
import RequestQuoteModal from "../components/RequestQuoteModal";
import { PERRY_MATILDA_CHARACTER_IMAGE } from "../utils/contactShowcaseHelpers";
import { formatTelHref } from "../../../shared/footerConsultationHelpers";
import { buildOrganizationJsonLd } from "../../../shared/seoMetadataHelpers";
import {
  CONTACT_DEPARTMENTS,
  CONTACT_LOCATIONS,
} from "../../../shared/siteContentHelpers";

export default function Contact() {
  const { contactSettings } = useSiteSettings();
  const [quoteModalOpen, setQuoteModalOpen] = useState(false);

  return (
    <div className="w-full bg-white flex flex-col">
      <PageMetadata
        title="Contact Perry Matilda – Get in Touch"
        description="Get in touch with Perry Matilda. Send a message, email, or call our showroom and specialist desks, or book a studio visit."
        canonicalPath="/contact"
        ogImage={PERRY_MATILDA_CHARACTER_IMAGE}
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

      {/* Primary Hero: Interactive Perry Matilda Contact Section */}
      <section className="w-full bg-white">
        <InteractiveContactSection variant="page" idPrefix="contact-page" />
      </section>

      {/* Department Contact Desks */}
      <section className="w-full bg-[#fafafa] py-14 sm:py-16 border-t border-neutral-200">
        <div className="w-full max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-10">
          <div className="mb-8">
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-[0.04em] text-neutral-950 uppercase m-0">
              DEPARTMENT DESKS
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {CONTACT_DEPARTMENTS.map((dept, idx) => {
              const displayPhone = idx === 0 ? contactSettings.phone : dept.phone;
              const displayEmail = idx === 0 ? contactSettings.email : dept.email;
              return (
                <div
                  key={dept.id}
                  className="rounded-none border border-neutral-200 bg-white p-5 flex flex-col justify-between gap-4 hover:border-neutral-950 transition-colors"
                >
                  <div>
                    <h3 className="text-sm font-extrabold uppercase tracking-[0.06em] text-neutral-950 m-0">
                      {dept.title}
                    </h3>

                    <div className="mt-4 space-y-2 text-xs text-neutral-700">
                      <div className="flex items-center gap-2">
                        <FiPhone className="text-neutral-900 shrink-0" />
                        <span className="font-semibold tabular-nums">{displayPhone}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <FiMail className="text-neutral-900 shrink-0" />
                        <span className="truncate">{displayEmail}</span>
                      </div>
                      <div className="flex items-center gap-2 text-neutral-500">
                        <FiClock className="text-neutral-400 shrink-0" />
                        <span>{dept.hours}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-3 border-t border-neutral-100">
                    <a
                      href={formatTelHref(displayPhone)}
                      className="flex-1 min-h-[40px] inline-flex items-center justify-center px-3 py-2 rounded-none bg-neutral-950 hover:bg-[#0e4b5d] !text-white text-[11px] font-extrabold uppercase tracking-[0.14em] no-underline transition-colors"
                    >
                      CALL
                    </a>
                    <a
                      href={`mailto:${displayEmail}`}
                      className="flex-1 min-h-[40px] inline-flex items-center justify-center px-3 py-2 rounded-none border border-neutral-900 bg-white hover:bg-neutral-950 hover:!text-white !text-neutral-950 text-[11px] font-extrabold uppercase tracking-[0.14em] no-underline transition-colors"
                    >
                      EMAIL
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Physical Locations & Showrooms */}
      <section className="w-full bg-white py-14 sm:py-16 border-t border-neutral-200">
        <div className="w-full max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-10">
          <div className="mb-8">
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-[0.04em] text-neutral-950 uppercase m-0">
              OUR LOCATIONS
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {CONTACT_LOCATIONS.map((loc) => (
              <div
                key={loc.id}
                className="rounded-none border border-neutral-200 bg-white p-6 flex flex-col justify-between gap-4 hover:border-neutral-950 transition-colors"
              >
                <div>
                  <span className="inline-block text-[10px] font-extrabold uppercase tracking-[0.12em] text-neutral-500">
                    {loc.badge}
                  </span>
                  <h3 className="mt-1.5 text-base font-extrabold uppercase tracking-[0.04em] text-neutral-950 m-0">
                    {loc.name}
                  </h3>
                  <div className="mt-3 space-y-2 text-xs text-neutral-600">
                    <div className="flex items-start gap-2">
                      <FiMapPin className="text-neutral-900 shrink-0 mt-0.5" />
                      <span>{loc.address}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <FiClock className="text-neutral-900 shrink-0" />
                      <span>{loc.hours}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <FiPhone className="text-neutral-900 shrink-0" />
                      <span className="font-semibold text-neutral-950 tabular-nums">
                        {loc.phone}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 pt-3 border-t border-neutral-100">
                  <a
                    href={loc.mapUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-none border border-neutral-900 bg-white hover:bg-neutral-950 hover:!text-white text-[11px] font-extrabold uppercase tracking-[0.12em] !text-neutral-950 no-underline transition-colors"
                  >
                    <span>DIRECTIONS</span>
                    <FiExternalLink className="text-xs" />
                  </a>
                  <button
                    type="button"
                    onClick={() => setQuoteModalOpen(true)}
                    className="flex-1 min-h-[40px] px-3 py-2 rounded-none bg-neutral-950 hover:bg-[#0e4b5d] border-0 !text-white text-[11px] font-extrabold uppercase tracking-[0.12em] cursor-pointer transition-colors"
                  >
                    BOOK VISIT
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
