import { useState, type FormEvent } from "react";
import { NavLink } from "react-router-dom";
import { FiArrowRight, FiCheck, FiMail, FiMapPin, FiPhone } from "react-icons/fi";
import BrandLogo from "../BrandLogo";
import AxiosConfig from "../../Context/AxiosConfig";
import { useSiteSettings } from "../../Context/SiteSettingsContext";
import { SeasonalRibbonBar } from "../SeasonalEffectsOverlay";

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
    <footer className="bg-slate-900 text-white border-t border-slate-800">
      <SeasonalRibbonBar placement="footer" />
      <div className="w-full max-w-[1720px] mx-auto px-4 sm:px-6 md:px-8 lg:px-10 xl:px-12 pt-14 pb-10">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-8 lg:gap-12 pb-12 border-b border-slate-800">
          {/* Brand Info */}
          <div className="lg:col-span-2 space-y-4">
            <NavLink
              to="/"
              aria-label="Perry Matilda Home"
              className="inline-flex items-center no-underline"
            >
              <BrandLogo variant="light" className="h-14 sm:h-16 w-auto" />
            </NavLink>
            <p className="text-sm text-slate-400 leading-relaxed max-w-sm">
              Architectural luxury furnishings, bespoke modular sofas, and sculptural interior seating designed for contemporary spaces worldwide.
            </p>
            <div className="space-y-1.5 text-xs text-slate-400">
              <div className="flex items-center gap-2">
                <FiMapPin className="text-teal-400 shrink-0" />
                <span>{contactSettings.address}</span>
              </div>
              <div className="flex items-center gap-2">
                <FiPhone className="text-teal-400 shrink-0" />
                <span>
                  {contactSettings.phone} ({contactSettings.showroomHours || "Mon – Sat · 8:30 AM – 6:00 PM"})
                </span>
              </div>
              <div className="flex items-center gap-2">
                <FiMail className="text-teal-400 shrink-0" />
                <span>{contactSettings.email}</span>
              </div>
            </div>
          </div>

          {/* Catalog Links */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold text-slate-200 uppercase tracking-wider">
              Collections
            </h4>
            <ul className="space-y-2 text-sm text-slate-400">
              <li>
                <NavLink to="/shop?category=sofa" className="hover:text-white transition-colors">
                  Drawing Room Sofas
                </NavLink>
              </li>
              <li>
                <NavLink to="/shop?category=chair" className="hover:text-white transition-colors">
                  Sculptural Chairs
                </NavLink>
              </li>
              <li>
                <NavLink to="/deals" className="hover:text-white transition-colors">
                  Promotional Seating Deals
                </NavLink>
              </li>
              <li>
                <NavLink to="/shop" className="hover:text-white transition-colors">
                  All Chairs &amp; Sofas
                </NavLink>
              </li>
              <li>
                <NavLink to="/request-quote" className="hover:text-white transition-colors">
                  Custom Upholstery Quotes
                </NavLink>
              </li>
            </ul>
          </div>

          {/* Customer Care & Company */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold text-slate-200 uppercase tracking-wider">
              Company &amp; Care
            </h4>
            <ul className="space-y-2 text-sm text-slate-400">
              <li>
                <NavLink to="/about" className="hover:text-white transition-colors">
                  About Us (Our Story &amp; Craft)
                </NavLink>
              </li>
              <li>
                <NavLink to="/contact" className="hover:text-white transition-colors">
                  Contact Us &amp; Inquiries
                </NavLink>
              </li>
              <li>
                <NavLink to="/categories" className="hover:text-white transition-colors">
                  Categories Catalog
                </NavLink>
              </li>
              <li>
                <NavLink to="/contact" className="hover:text-white transition-colors">
                  Book Site &amp; Studio Visit
                </NavLink>
              </li>
              <li>
                <NavLink to="/OrderCart" className="hover:text-white transition-colors">
                  Shopping &amp; Quote Cart
                </NavLink>
              </li>
            </ul>
          </div>

          {/* Newsletter */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold text-slate-200 uppercase tracking-wider">
              Join Furnish Circle
            </h4>
            <p className="text-xs text-slate-400 leading-relaxed">
              Receive limited showroom drop previews, designer interviews, and code{" "}
              <span className="font-mono text-teal-300 font-bold">FURNISH30</span> privileges.
            </p>
            <form onSubmit={handleSubscribe} className="space-y-2">
              <div className="relative">
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter your email"
                  required
                  disabled={submitting}
                  className="w-full bg-slate-800 text-xs text-white placeholder-slate-500 rounded-xl px-3.5 py-2.5 pr-11 focus:outline-none focus:ring-2 focus:ring-teal-400"
                />
                <button
                  type="submit"
                  disabled={submitting}
                  aria-label="Subscribe to newsletter"
                  className="absolute right-1 top-1 bottom-1 px-3 bg-[#0e4b5d] hover:bg-teal-600 text-white rounded-lg text-xs font-semibold flex items-center justify-center transition-colors cursor-pointer disabled:opacity-60"
                >
                  <FiArrowRight />
                </button>
              </div>
              {subscribed && (
                <p className="text-[11px] text-teal-400 flex items-center gap-1">
                  <FiCheck /> Subscribed to Furnish Circle!
                </p>
              )}
              {errorMsg && <p className="text-[11px] text-rose-400">{errorMsg}</p>}
            </form>
          </div>
        </div>

        {/* Bottom Credits & Copyright */}
        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div>
            © {new Date().getFullYear()} Perry Matilda. Architectural and residential showroom.
          </div>
          <div className="flex flex-wrap items-center gap-4 sm:gap-6">
            <NavLink to="/about" className="hover:text-slate-300 text-slate-500 no-underline">
              About Us
            </NavLink>
            <NavLink to="/contact" className="hover:text-slate-300 text-slate-500 no-underline">
              Contact Us
            </NavLink>
            <NavLink to="/categories" className="hover:text-slate-300 text-slate-500 no-underline">
              Categories
            </NavLink>
            <NavLink to="/profile?tab=services" className="hover:text-slate-300 text-slate-500 no-underline">
              Services &amp; Parts
            </NavLink>
            <NavLink to="/profile?tab=support" className="hover:text-slate-300 text-slate-500 no-underline">
              Help &amp; Support
            </NavLink>
            <NavLink to="/resources" className="hover:text-slate-300 text-slate-500 no-underline">
              Resources
            </NavLink>
            <NavLink to="/blogs" className="hover:text-slate-300 text-slate-500 no-underline">
              Journal
            </NavLink>
            <NavLink to="/request-quote" className="hover:text-slate-300 text-slate-500 no-underline">
              Trade RFQ
            </NavLink>
            <NavLink to="/track-order" className="hover:text-slate-300 text-slate-500 no-underline">
              Order Tracking
            </NavLink>
          </div>
        </div>
      </div>
    </footer>
  );
}
