import { useState, type FormEvent } from "react";
import { NavLink } from "react-router-dom";
import { FiArrowRight, FiCheck, FiMail, FiMapPin, FiPhone } from "react-icons/fi";

export default function FurnishFooter() {
  const [email, setEmail] = useState("");
  const [subscribed, setSubscribed] = useState(false);

  const handleSubscribe = (e: FormEvent) => {
    e.preventDefault();
    if (email.trim()) {
      setSubscribed(true);
      setEmail("");
      setTimeout(() => setSubscribed(false), 4000);
    }
  };

  return (
    <footer className="bg-slate-900 text-white pt-14 pb-10 border-t border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-8 lg:gap-12 pb-12 border-b border-slate-800">
          {/* Brand Info */}
          <div className="lg:col-span-2 space-y-4">
            <NavLink
              to="/"
              aria-label="Perry Matilda Home"
              className="inline-flex items-center bg-white rounded-xl px-3 py-2 shadow-sm no-underline"
            >
              <img
                src="/assets/aistudio/WhatsApp_Image_2026-12-06_at_8.31.16_PM_f1ee92f5.jpeg"
                alt="Perry Matilda"
                className="h-10 sm:h-11 w-auto object-contain"
              />
            </NavLink>
            <p className="text-sm text-slate-400 leading-relaxed max-w-sm">
              Architectural luxury furnishings, bespoke modular sofas, and sculptural interior seating designed for contemporary spaces worldwide.
            </p>
            <div className="space-y-1.5 text-xs text-slate-400">
              <div className="flex items-center gap-2">
                <FiMapPin className="text-teal-400 shrink-0" />
                <span>Showroom &amp; Design Studio, 420 Atelier Blvd</span>
              </div>
              <div className="flex items-center gap-2">
                <FiPhone className="text-teal-400 shrink-0" />
                <span>+1 (800) 489-3288 (Mon-Sat 9AM-8PM)</span>
              </div>
              <div className="flex items-center gap-2">
                <FiMail className="text-teal-400 shrink-0" />
                <span>concierge@furnish-store.com</span>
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
                <NavLink to="/products" className="hover:text-white transition-colors">
                  Drawing Room Sofas
                </NavLink>
              </li>
              <li>
                <NavLink to="/products" className="hover:text-white transition-colors">
                  Sculptural Chairs
                </NavLink>
              </li>
              <li>
                <NavLink to="/products" className="hover:text-white transition-colors">
                  Dining Pedestals
                </NavLink>
              </li>
              <li>
                <NavLink to="/products" className="hover:text-white transition-colors">
                  Architectural Lighting
                </NavLink>
              </li>
              <li>
                <NavLink to="/products" className="hover:text-white transition-colors">
                  Outdoor Loungers
                </NavLink>
              </li>
            </ul>
          </div>

          {/* Customer Care */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold text-slate-200 uppercase tracking-wider">
              Showroom Care
            </h4>
            <ul className="space-y-2 text-sm text-slate-400">
              <li>
                <NavLink to="/contact" className="hover:text-white transition-colors">
                  Book Virtual Consultation
                </NavLink>
              </li>
              <li>
                <NavLink to="/resources" className="hover:text-white transition-colors">
                  Material &amp; Leather Guide
                </NavLink>
              </li>
              <li>
                <NavLink to="/about" className="hover:text-white transition-colors">
                  Our Craft Legacy
                </NavLink>
              </li>
              <li>
                <NavLink to="/request-quote" className="hover:text-white transition-colors">
                  Custom Trade Quotations
                </NavLink>
              </li>
              <li>
                <NavLink to="/profile" className="hover:text-white transition-colors">
                  Order Tracking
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
              Receive limited showroom drop previews, designer interviews, and exclusive 10% private voucher.
            </p>
            <form onSubmit={handleSubscribe} className="space-y-2">
              <div className="relative">
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter your email"
                  required
                  className="w-full bg-slate-800 text-xs text-white placeholder-slate-500 rounded-xl px-3.5 py-2.5 focus:outline-none focus:ring-2 focus:ring-teal-400"
                />
                <button
                  type="submit"
                  className="absolute right-1 top-1 bottom-1 px-3 bg-[#0e4b5d] hover:bg-teal-600 text-white rounded-lg text-xs font-semibold flex items-center justify-center transition-colors cursor-pointer"
                >
                  <FiArrowRight />
                </button>
              </div>
              {subscribed && (
                <p className="text-[11px] text-teal-400 flex items-center gap-1">
                  <FiCheck /> Subscribed to Furnish Circle!
                </p>
              )}
            </form>
          </div>
        </div>

        {/* Bottom Credits & Copyright */}
        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div>
            © {new Date().getFullYear()} Furnish. All rights reserved. Architectural and residential showroom.
          </div>
          <div className="flex items-center gap-6">
            <span className="hover:text-slate-400 cursor-pointer">Privacy Policy</span>
            <span className="hover:text-slate-400 cursor-pointer">Terms of Service</span>
            <span className="hover:text-slate-400 cursor-pointer">30-Day Guarantee</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
