import React, { useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import {
  FiSearch,
  FiHeart,
  FiShoppingBag,
  FiUser,
  FiMenu,
  FiX,
  FiSmartphone,
  FiCheck,
} from "react-icons/fi";
import { useFurniture } from "../../Context/useFurniture";
import { useAuth } from "../../Context/AuthContext";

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

  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navLinks = [
    { label: "Home", to: "/" },
    { label: "Shop", to: "/products" },
    { label: "Product", to: "/products" },
    { label: "About Us", to: "/about" },
    { label: "Contact Us", to: "/contact" },
    { label: "Blog", to: "/blogs" },
  ];

  return (
    <>
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-100 transition-all">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between gap-6">
          {/* Brand Wordmark (Furnish. with bold font and stylish dot) */}
          <NavLink
            to="/"
            className="flex items-center gap-1 text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 no-underline shrink-0 select-none group"
          >
            <span className="flex items-center">
              <span className="w-2.5 h-6 bg-[#0e4b5d] rounded-l-md mr-1 transform group-hover:scale-y-110 transition-transform"></span>
              Furnish<span className="text-[#0e4b5d]">.</span>
            </span>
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
                className={({ isActive }) =>
                  `relative py-1 no-underline transition-colors whitespace-nowrap hover:text-slate-900 ${
                    isActive && link.to === "/"
                      ? "text-slate-900 font-semibold after:absolute after:bottom-0 after:left-0 after:right-0 after:h-[2px] after:bg-[#0e4b5d]"
                      : "text-slate-600"
                  }`
                }
              >
                {link.label}
              </NavLink>
            ))}
          </nav>

          {/* Right Action Icons (Search, Heart, Cart, Avatar, Mobile Switcher) */}
          <div className="flex items-center gap-2 sm:gap-3">
            {/* Desktop Simulator Toggle */}
            <button
              type="button"
              onClick={() => setIsMobileDeviceSimulated(!isMobileDeviceSimulated)}
              className={`hidden lg:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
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

            {/* Search Trigger */}
            <button
              type="button"
              onClick={() => setIsSearchOpen(!isSearchOpen)}
              className="w-10 h-10 rounded-full flex items-center justify-center text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
              aria-label="Search furniture catalog"
            >
              <FiSearch className="text-lg" />
            </button>

            {/* Wishlist Button with Badge */}
            <button
              type="button"
              onClick={() => setIsWishlistOpen(true)}
              className="relative w-10 h-10 rounded-full flex items-center justify-center text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
              aria-label="View Wishlist"
            >
              <FiHeart className="text-lg" />
              {wishlist.length > 0 && (
                <span className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-[#c85a32] text-white text-[10px] font-bold flex items-center justify-center shadow-xs">
                  {wishlist.length}
                </span>
              )}
            </button>

            {/* Cart Button with Counter Badge */}
            <button
              type="button"
              onClick={() => setIsCartOpen(true)}
              className="relative w-10 h-10 rounded-full flex items-center justify-center text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
              aria-label="Shopping Cart"
            >
              <FiShoppingBag className="text-lg" />
              {cartCount > 0 && (
                <span className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-[#0e4b5d] text-white text-[10px] font-bold flex items-center justify-center shadow-xs">
                  {cartCount}
                </span>
              )}
            </button>

            {/* Profile Avatar */}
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

            {/* Mobile Menu Hamburger (for tablet/mobile top) */}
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
          <div className="border-t border-slate-100 bg-slate-50/90 backdrop-blur-md px-4 py-3 animate-fadeIn">
            <div className="max-w-3xl mx-auto flex items-center gap-3">
              <FiSearch className="text-slate-400 text-lg" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search sofas, chairs, pedestal tables, lighting..."
                autoFocus
                className="w-full bg-transparent text-sm sm:text-base text-slate-800 placeholder-slate-400 focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="text-xs text-slate-400 hover:text-slate-600 px-2 py-1"
                >
                  Clear
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsSearchOpen(false)}
                className="text-xs font-semibold text-[#0e4b5d] hover:underline whitespace-nowrap ml-2"
              >
                Close
              </button>
            </div>
          </div>
        )}

        {/* Mobile Navigation Dropdown Menu */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-slate-100 bg-white px-6 py-5 space-y-3 shadow-lg animate-fadeIn">
            {navLinks.map((link) => (
              <NavLink
                key={link.label}
                to={link.to}
                onClick={() => setMobileMenuOpen(false)}
                className="block text-base font-medium text-slate-800 hover:text-[#0e4b5d] py-1.5 no-underline"
              >
                {link.label}
              </NavLink>
            ))}
            <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
              <button
                type="button"
                onClick={() => {
                  setIsMobileDeviceSimulated(!isMobileDeviceSimulated);
                  setMobileMenuOpen(false);
                }}
                className="text-xs font-semibold text-[#0e4b5d] flex items-center gap-1.5"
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
                className="text-xs font-semibold text-slate-700"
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
