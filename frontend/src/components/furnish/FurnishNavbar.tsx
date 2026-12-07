import { useState, type FormEvent } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  FiSearch,
  FiHeart,
  FiShoppingBag,
  FiUser,
  FiMenu,
  FiX,
  FiSmartphone,
  FiCheck,
  FiArrowRight,
} from "react-icons/fi";
import { useFurniture } from "../../Context/useFurniture";
import { useAuth } from "../../Context/AuthContext";
import BrandLogo from "../BrandLogo";
import TopPromoRibbon from "./TopPromoRibbon";

export default function FurnishNavbar() {
  const {
    cartCount,
    wishlist,
    setIsCartOpen,
    setIsWishlistOpen,
    isMobileDeviceSimulated,
    setIsMobileDeviceSimulated,
    searchQuery,
    setSearchQuery,
  } = useFurniture();
  const { isLoggedIn, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navLinks = [
    { label: "Home", to: "/" },
    { label: "Shop", to: "/shop" },
    { label: "Product", to: "/products" },
    { label: "About Us", to: "/about" },
    { label: "Contact Us", to: "/contact" },
    { label: "Blog", to: "/blogs" },
  ];

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    if (location.pathname === "/products") {
      navigate(trimmed ? `/products?q=${encodeURIComponent(trimmed)}` : "/products");
    } else {
      navigate(trimmed ? `/shop?q=${encodeURIComponent(trimmed)}` : "/shop");
    }
    setIsSearchOpen(false);
  };

  return (
    <>
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-100 transition-all">
        <TopPromoRibbon />
        <div className="w-full max-w-[1720px] mx-auto px-4 sm:px-6 md:px-8 lg:px-10 xl:px-12 h-[76px] sm:h-24 flex items-center justify-between gap-4 sm:gap-6">
          {/* Brand Logo */}
          <NavLink
            to="/"
            aria-label="Perry Matilda Home"
            className="flex items-center gap-2 no-underline shrink-0 select-none group py-1"
          >
            <BrandLogo className="h-14 sm:h-[68px] lg:h-[74px] w-auto transition-transform duration-200 group-hover:scale-[1.02]" />
          </NavLink>

          {/* Desktop Navigation Links */}
          <nav
            aria-label="Main Navigation"
            className="hidden md:flex items-center gap-8 text-sm font-medium text-slate-600"
          >
            {navLinks.map((link) => (
              <NavLink
                key={link.label}
                to={link.to}
                end={link.to === "/"}
                className={({ isActive }) =>
                  `relative py-1 no-underline transition-colors whitespace-nowrap shrink-0 hover:text-slate-900 ${
                    isActive
                      ? "text-slate-900 font-semibold after:absolute after:bottom-0 after:left-0 after:right-0 after:h-[2px] after:bg-[#0e4b5d]"
                      : "text-slate-600"
                  }`
                }
              >
                {link.label}
              </NavLink>
            ))}
          </nav>

          {/* Right Action Icons */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setIsMobileDeviceSimulated(!isMobileDeviceSimulated)}
              className={`hidden lg:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer whitespace-nowrap ${
                isMobileDeviceSimulated
                  ? "bg-[#0e4b5d] text-white border-[#0e4b5d] shadow-sm"
                  : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
              }`}
              title="Toggle Mobile Touch Showcase Frame"
            >
              <FiSmartphone className="text-sm" />
              <span>Mobile Showcase</span>
              {isMobileDeviceSimulated && <FiCheck className="text-xs ml-0.5" />}
            </button>

            <button
              type="button"
              onClick={() => setIsSearchOpen(!isSearchOpen)}
              className="w-10 h-10 rounded-full flex items-center justify-center text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
              aria-label="Search furniture catalog"
            >
              <FiSearch className="text-lg" />
            </button>

            <button
              type="button"
              onClick={() => setIsWishlistOpen(true)}
              className="relative w-10 h-10 rounded-full flex items-center justify-center text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
              aria-label="View Wishlist"
            >
              <FiHeart className="text-lg" />
              {wishlist.length > 0 && (
                <span className="absolute top-1.5 right-1.5 min-w-4 h-4 px-1 rounded-full bg-[#c85a32] text-white text-[10px] font-bold flex items-center justify-center shadow-xs tabular-nums">
                  {wishlist.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setIsCartOpen(true)}
              className="relative w-10 h-10 rounded-full flex items-center justify-center text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
              aria-label="Shopping Cart"
            >
              <FiShoppingBag className="text-lg" />
              {cartCount > 0 && (
                <span className="absolute top-1.5 right-1.5 min-w-4 h-4 px-1 rounded-full bg-[#0e4b5d] text-white text-[10px] font-bold flex items-center justify-center shadow-xs tabular-nums">
                  {cartCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => navigate(isLoggedIn ? "/profile" : "/profile-login")}
              className="w-10 h-10 rounded-full overflow-hidden border border-slate-200 flex items-center justify-center bg-slate-100 hover:ring-2 hover:ring-[#0e4b5d]/30 transition-all cursor-pointer"
              aria-label="Account Profile"
            >
              {isLoggedIn && user?.logo ? (
                <img
                  src={user.logo}
                  alt={user.name || "User"}
                  className="w-full h-full object-cover"
                />
              ) : (
                <FiUser className="text-slate-600 text-base" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="md:hidden w-10 h-10 rounded-full flex items-center justify-center text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
              aria-label="Toggle Navigation Menu"
            >
              {mobileMenuOpen ? <FiX className="text-xl" /> : <FiMenu className="text-xl" />}
            </button>
          </div>
        </div>

        {/* Live Search Drawer / Input Bar */}
        {isSearchOpen && (
          <div className="border-t border-slate-100 bg-slate-50/95 backdrop-blur-md px-4 py-3 animate-fadeIn">
            <form onSubmit={handleSearchSubmit} className="max-w-3xl mx-auto flex items-center gap-3">
              <FiSearch className="text-slate-400 text-lg shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search showroom furniture, architectural doors, windows, lighting..."
                autoFocus
                className="w-full bg-transparent text-sm sm:text-base text-slate-800 placeholder-slate-400 focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="text-xs text-slate-400 hover:text-slate-600 px-2 py-1 cursor-pointer"
                >
                  Clear
                </button>
              )}
              <button
                type="submit"
                className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-[#0e4b5d] hover:bg-[#09323e] text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
              >
                <span>Search</span>
                <FiArrowRight className="text-xs" />
              </button>
              <button
                type="button"
                onClick={() => setIsSearchOpen(false)}
                className="text-xs font-semibold text-slate-500 hover:text-slate-800 whitespace-nowrap ml-1 cursor-pointer"
              >
                Close
              </button>
            </form>
          </div>
        )}

        {/* Mobile Navigation Dropdown Menu */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-slate-100 bg-white px-6 py-5 space-y-3 shadow-lg animate-fadeIn">
            {navLinks.map((link) => (
              <NavLink
                key={link.label}
                to={link.to}
                end={link.to === "/"}
                onClick={() => setMobileMenuOpen(false)}
                className={({ isActive }) =>
                  `block text-base font-medium py-1.5 no-underline ${
                    isActive ? "text-[#0e4b5d] font-bold" : "text-slate-800 hover:text-[#0e4b5d]"
                  }`
                }
              >
                {link.label}
              </NavLink>
            ))}
            <NavLink
              to="/OrderCart"
              onClick={() => setMobileMenuOpen(false)}
              className="block text-base font-medium text-slate-800 hover:text-[#0e4b5d] py-1.5 no-underline"
            >
              Architectural Quote Cart
            </NavLink>
            <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
              <button
                type="button"
                onClick={() => {
                  setIsMobileDeviceSimulated(!isMobileDeviceSimulated);
                  setMobileMenuOpen(false);
                }}
                className="text-xs font-semibold text-[#0e4b5d] flex items-center gap-1.5 cursor-pointer"
              >
                <FiSmartphone />
                <span>{isMobileDeviceSimulated ? "Exit Mobile Mode" : "Switch to Mobile View"}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  navigate(isLoggedIn ? "/profile" : "/profile-login");
                  setMobileMenuOpen(false);
                }}
                className="text-xs font-semibold text-slate-700 cursor-pointer"
              >
                {isLoggedIn ? "My Account" : "Sign In"}
              </button>
            </div>
          </div>
        )}
      </header>
    </>
  );
}
