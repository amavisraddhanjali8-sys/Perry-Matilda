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
      <section className="w-full bg-[#fafafa] py-14 sm:py-16 border-t border-slate-100">
        <div className="w-full max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-10">
          <div className="text-center max-w-xl mx-auto mb-10">
            <span className="inline-flex items-center gap-2 rounded-full bg-[#fdecef] px-3.5 py-1 text-xs font-semibold text-[#c81e2b]">
              <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[#e6192e]" />
              Speak With Specialists
            </span>
            <h2 className="mt-3 text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 m-0 font-['Plus_Jakarta_Sans',sans-serif]">
              Department Desks
            </h2>
            <p className="mt-2 text-sm text-slate-600 m-0">
              Call or email the right team directly for inquiries, sizing, and support.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {CONTACT_DEPARTMENTS.map((dept, idx) => {
              const displayPhone = idx === 0 ? contactSettings.phone : dept.phone;
              const displayEmail = idx === 0 ? contactSettings.email : dept.email;
              return (
                <div
                  key={dept.id}
                  className="rounded-2xl border border-slate-200/80 bg-white p-5 flex flex-col justify-between gap-4 hover:border-rose-200 hover:shadow-[0_14px_34px_-18px_rgba(217,27,44,0.18)] transition-all"
                >
                  <div>
                    <h3 className="text-[15px] font-bold text-slate-900 m-0 font-['Plus_Jakarta_Sans',sans-serif]">
                      {dept.title}
                    </h3>
                    <p className="mt-1 text-xs text-slate-600 m-0 leading-relaxed">
                      {dept.role}
                    </p>

                    <div className="mt-4 space-y-2 text-xs text-slate-700">
                      <div className="flex items-center gap-2">
                        <FiPhone className="text-[#d91b2c] shrink-0" />
                        <span className="font-semibold tabular-nums">{displayPhone}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <FiMail className="text-[#d91b2c] shrink-0" />
                        <span className="truncate">{displayEmail}</span>
                      </div>
                      <div className="flex items-center gap-2 text-slate-500">
                        <FiClock className="text-slate-400 shrink-0" />
                        <span>{dept.hours}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-3 border-t border-slate-100">
                    <a
                      href={formatTelHref(displayPhone)}
                      className="flex-1 min-h-[40px] inline-flex items-center justify-center px-3 py-2 rounded-lg bg-[#e6192e] hover:bg-[#c81426] !text-white text-xs font-semibold no-underline transition-colors"
                    >
                      Call
                    </a>
                    <a
                      href={`mailto:${displayEmail}`}
                      className="flex-1 min-h-[40px] inline-flex items-center justify-center px-3 py-2 rounded-lg border border-slate-200 bg-white hover:border-rose-300 hover:!text-[#c81e2b] !text-slate-800 text-xs font-semibold no-underline transition-colors"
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

      {/* Physical Locations & Showrooms */}
      <section className="w-full bg-white py-14 sm:py-16 border-t border-slate-100">
        <div className="w-full max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-10">
          <div className="text-center max-w-xl mx-auto mb-10">
            <span className="inline-flex items-center gap-2 rounded-full bg-[#fdecef] px-3.5 py-1 text-xs font-semibold text-[#c81e2b]">
              <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[#e6192e]" />
              Showrooms &amp; Studio
            </span>
            <h2 className="mt-3 text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 m-0 font-['Plus_Jakarta_Sans',sans-serif]">
              Our Locations
            </h2>
            <p className="mt-2 text-sm text-slate-600 m-0">
              Visit us in person to view finishes, seating, and custom installations.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {CONTACT_LOCATIONS.map((loc) => (
              <div
                key={loc.id}
                className="rounded-2xl border border-slate-200/80 bg-white p-6 flex flex-col justify-between gap-4 shadow-[0_8px_24px_-16px_rgba(15,23,42,0.12)] hover:border-rose-200 transition-all"
              >
                <div>
                  <span className="inline-block text-[11px] font-bold uppercase tracking-wider text-[#c81e2b]">
                    {loc.badge}
                  </span>
                  <h3 className="mt-1.5 text-lg font-bold text-slate-900 m-0 font-['Plus_Jakarta_Sans',sans-serif]">
                    {loc.name}
                  </h3>
                  <div className="mt-3 space-y-2 text-xs text-slate-600">
                    <div className="flex items-start gap-2">
                      <FiMapPin className="text-[#d91b2c] shrink-0 mt-0.5" />
                      <span>{loc.address}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <FiClock className="text-[#d91b2c] shrink-0" />
                      <span>{loc.hours}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <FiPhone className="text-[#d91b2c] shrink-0" />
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
                    className="flex-1 min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:border-rose-300 hover:!text-[#c81e2b] text-xs font-semibold !text-slate-800 no-underline transition-colors"
                  >
                    <span>Directions</span>
                    <FiExternalLink className="text-xs" />
                  </a>
                  <button
                    type="button"
                    onClick={() => setQuoteModalOpen(true)}
                    className="flex-1 min-h-[40px] px-3 py-2 rounded-lg bg-[#e6192e] hover:bg-[#c81426] border-0 !text-white text-xs font-semibold cursor-pointer transition-colors"
                  >
                    Book Visit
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
