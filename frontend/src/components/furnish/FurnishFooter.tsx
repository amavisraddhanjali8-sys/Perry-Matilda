import { useState, type FormEvent } from "react";
import { NavLink } from "react-router-dom";
import { FiArrowRight, FiArrowUpRight, FiCheck, FiMail, FiMapPin, FiPhone } from "react-icons/fi";
import BrandLogo from "../BrandLogo";
import AxiosConfig from "../../Context/AxiosConfig";
import { useSiteSettings } from "../../Context/SiteSettingsContext";
import FooterChairParticleStage from "./FooterChairParticleStage";

const COLLECTION_LINKS = [
  { to: "/shop?category=sofa", label: "Drawing Room Sofas" },
  { to: "/shop?category=chair", label: "Sculptural Chairs" },
  { to: "/deals", label: "Promotional Deals" },
  { to: "/shop", label: "All Products" },
  { to: "/request-quote", label: "Custom Quotes" },
];

const COMPANY_LINKS = [
  { to: "/about", label: "About Us" },
  { to: "/contact", label: "Contact & Inquiries" },
  { to: "/categories", label: "Categories" },
  { to: "/services", label: "Service Centre" },
  { to: "/OrderCart", label: "Quotation Cart" },
];

const UTILITY_LINKS = [
  { to: "/about", label: "About Us" },
  { to: "/contact", label: "Contact Us" },
  { to: "/categories", label: "Categories" },
  { to: "/services", label: "Service Centre" },
  { to: "/support", label: "Help & Support" },
  { to: "/resources", label: "Resources" },
  { to: "/request-quote", label: "Trade RFQ" },
  { to: "/track-order", label: "Order Tracking" },
];

export default function FurnishFooter() {
  const { contactSettings } = useSiteSettings();
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [subscribed, setSubscribed] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const handleSubscribe = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = email.trim();
    if (!trimmed) return;
    setSubmitting(true);
    setErrorMsg("");
    try {
      await AxiosConfig.post("/api/contact-inquiries", {
        name: "Furnish Circle Subscriber",
        email: trimmed,
        intent: "Newsletter Subscription",
        department: "Marketing & Newsletter",
        subject: "Furnish Circle Newsletter Signup",
        message: "Subscribed via Furnish storefront footer newsletter.",
        source: "footer_newsletter",
      });
      setSubscribed(true);
      setEmail("");
      setTimeout(() => setSubscribed(false), 5000);
    } catch {
      setErrorMsg("Unable to subscribe right now. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <footer className="bg-[#070a0e] text-white border-t border-neutral-800/90">
      {/* Main Footer Grid: Directory & Concierge on Left, Interactive 3D Blue Particle Module on Right */}
      <div className="w-full max-w-[1720px] mx-auto px-4 sm:px-6 md:px-8 lg:px-10 xl:px-12 pt-12 pb-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-stretch pb-10 border-b border-neutral-800/90">
          {/* Left Side (8 cols): Brand, Navigation Columns & Furnish Circle Newsletter */}
          <div className="lg:col-span-8 flex flex-col justify-between gap-10">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-8 lg:gap-8">
              {/* Brand & Flagship Showroom */}
              <div className="sm:col-span-6 space-y-5">
                <NavLink
                  to="/"
                  aria-label="Perry Matilda Home"
                  className="inline-flex items-center no-underline"
                >
                  <BrandLogo variant="light" className="h-14 sm:h-16 w-auto" />
                </NavLink>

                <p className="text-sm text-neutral-300/90 leading-relaxed max-w-md m-0">
                  Architectural furnishings, modular seating, and precision interior joinery crafted
                  for private residences and commercial spaces.
                </p>

                <div className="pt-2 border-t border-neutral-800/80 space-y-2.5 text-xs text-neutral-300">
                  <div className="flex items-start gap-2.5">
                    <FiMapPin className="text-sky-400 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{contactSettings.address}</span>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <FiPhone className="text-sky-400 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>
                      {contactSettings.phone} ·{" "}
                      <span className="text-neutral-400">
                        {contactSettings.showroomHours || "Mon – Sat · 8:30 AM – 6:00 PM"}
                      </span>
                    </span>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <FiMail className="text-sky-400 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{contactSettings.email}</span>
                  </div>
                </div>
              </div>

              {/* Collections */}
              <div className="sm:col-span-3 space-y-4">
                <h4 className="text-[11px] font-bold text-neutral-400 uppercase tracking-[0.18em] m-0">
                  Collections
                </h4>
                <ul className="space-y-2.5 text-sm list-none p-0 m-0">
                  {COLLECTION_LINKS.map((item) => (
                    <li key={item.to}>
                      <NavLink
                        to={item.to}
                        className="group inline-flex items-center gap-1.5 !text-neutral-300 hover:!text-white transition-colors no-underline"
                      >
                        <span>{item.label}</span>
                        <FiArrowUpRight
                          className="w-3.5 h-3.5 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all text-sky-400"
                          aria-hidden="true"
                        />
                      </NavLink>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Company & Care */}
              <div className="sm:col-span-3 space-y-4">
                <h4 className="text-[11px] font-bold text-neutral-400 uppercase tracking-[0.18em] m-0">
                  Company &amp; Care
                </h4>
                <ul className="space-y-2.5 text-sm list-none p-0 m-0">
                  {COMPANY_LINKS.map((item) => (
                    <li key={item.to}>
                      <NavLink
                        to={item.to}
                        className="group inline-flex items-center gap-1.5 !text-neutral-300 hover:!text-white transition-colors no-underline"
                      >
                        <span>{item.label}</span>
                        <FiArrowUpRight
                          className="w-3.5 h-3.5 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all text-sky-400"
                          aria-hidden="true"
                        />
                      </NavLink>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Furnish Circle Dispatch Strip */}
            <div className="bg-[#0c1117] border border-neutral-800/90 p-5 sm:p-6">
              <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
                <div className="md:col-span-6 space-y-1.5">
                  <h4 className="text-[11px] font-bold text-sky-300 uppercase tracking-[0.18em] m-0">
                    Join Furnish Circle
                  </h4>
                  <p className="text-xs sm:text-sm text-neutral-300 leading-relaxed m-0">
                    Private showroom previews and code{" "}
                    <span className="font-mono text-sky-300 font-semibold">FURNISH30</span>{" "}
                    privileges on architectural collections.
                  </p>
                </div>

                <div className="md:col-span-6 space-y-2">
                  <form onSubmit={handleSubscribe} className="space-y-2">
                    <div className="flex items-stretch border border-neutral-700/90 bg-[#070a0e] focus-within:border-sky-400 transition-colors">
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="Enter your email address"
                        required
                        disabled={submitting}
                        className="flex-1 min-w-0 bg-transparent text-xs text-white placeholder-neutral-500 rounded-none px-4 py-3 focus:outline-none border-0"
                      />
                      <button
                        type="submit"
                        disabled={submitting}
                        aria-label="Subscribe to newsletter"
                        className="px-5 bg-white hover:bg-[#0e4b5d] text-neutral-950 hover:text-white rounded-none text-xs font-bold uppercase tracking-[0.14em] inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60 border-0 shrink-0 whitespace-nowrap"
                      >
                        <span>Join</span>
                        <FiArrowRight aria-hidden="true" />
                      </button>
                    </div>

                    {subscribed && (
                      <p className="text-xs text-sky-300 flex items-center gap-1.5 m-0">
                        <FiCheck aria-hidden="true" /> Subscribed to Furnish Circle.
                      </p>
                    )}
                    {errorMsg && <p className="text-xs text-rose-400 m-0">{errorMsg}</p>}
                  </form>

                  <div className="flex items-center justify-between gap-4 text-[11px] pt-1">
                    <span className="text-neutral-400">Architects &amp; interior trade</span>
                    <NavLink
                      to="/request-quote"
                      className="inline-flex items-center gap-1 !text-sky-300 hover:!text-white font-semibold no-underline transition-colors whitespace-nowrap"
                    >
                      Request Trade Quote <FiArrowUpRight aria-hidden="true" />
                    </NavLink>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right Side (4 cols): Pure Interactive 3D Blue Chair Particle Module */}
          <div className="lg:col-span-4 flex items-center justify-center">
            <FooterChairParticleStage className="w-full h-[360px] sm:h-[400px] lg:h-full lg:min-h-[430px]" />
          </div>
        </div>

        {/* Bottom Copyright & Utility Navigation */}
        <div className="pt-7 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-neutral-400">
          <div>
            © {new Date().getFullYear()} Perry Matilda · Architectural and residential showroom.
          </div>
          <div className="flex flex-wrap items-center justify-center sm:justify-end gap-x-5 gap-y-2">
            {UTILITY_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className="hover:!text-white !text-neutral-400 no-underline transition-colors whitespace-nowrap"
              >
                {item.label}
              </NavLink>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}
