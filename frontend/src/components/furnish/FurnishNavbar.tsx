import { useState, type FormEvent, useRef, useEffect } from "react";
import { NavLink, useLocation, useNavigate, Link } from "react-router-dom";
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
  FiTruck,
  FiChevronDown,
  FiZap,
  FiGrid,
  FiPhone,
  FiLogOut,
} from "react-icons/fi";
import { useFurniture } from "../../Context/useFurniture";
import { useAuth } from "../../Context/AuthContext";
import BrandLogo from "../BrandLogo";
import TopPromoRibbon from "./TopPromoRibbon";
import { SUPPORTED_CURRENCY_CODES } from "../../../../shared/currencyHelpers";

const DEPARTMENTS = [
  {
    name: "Living Room & Sofas",
    path: "/shop?room=drawing",
    count: "24+ Pieces",
    desc: "Sculptural curved seating, bespoke sectionals, lounge suites",
  },
  {
    name: "Ergonomic & Accent Chairs",
    path: "/shop?category=chair",
    count: "18+ Pieces",
    desc: "Irul wood armchairs, swivel velvet dining chairs",
  },
  {
    name: "Dining & Pedestal Tables",
    path: "/shop?category=table",
    count: "15+ Pieces",
    desc: "Travertine and solid oak round pedestals, banquet consoles",
  },
  {
    name: "Architectural Aluminium Doors",
    path: "/products",
    count: "12 Systems",
    desc: "Slim-profile sliding glass doors, pivot systems, bi-folds",
  },
  {
    name: "Acoustic Glazing & Partitions",
    path: "/products",
    count: "9 Systems",
    desc: "Soundproof conference glass, minimalist steel mullions",
  },
  {
    name: "Lighting & Accents",
    path: "/shop?category=lamp",
    count: "16+ Pieces",
    desc: "Pendant domes, brushed brass floor luminaires",
  },
];

const PREDICTIVE_SUGGESTIONS = [
  { title: "Bespoke Curved Teal Lounge Sofa", category: "Sofas", link: "/shop?q=sofa" },
  { title: "Bondi Handcrafted Pedestal Table", category: "Dining", link: "/shop?q=table" },
  { title: "Minimalist Irul Wood Accent Chair", category: "Chairs", link: "/shop?q=chair" },
  { title: "Architectural Aluminium Sliding Doors", category: "Architectural", link: "/products" },
  { title: "Double Glazed Acoustic Partition Wall", category: "Glazing", link: "/products" },
  { title: "Brushed Brass Minimalist Pendant Lamp", category: "Lighting", link: "/shop?q=lamp" },
];

export default function FurnishNavbar() {
  const {
    cartCount,
    cartSubtotal,
    wishlist,
    setIsCartOpen,
    setIsWishlistOpen,
    isMobileDeviceSimulated,
    setIsMobileDeviceSimulated,
    searchQuery,
    setSearchQuery,
    currency,
    setCurrency,
  } = useFurniture();
  const { isLoggedIn, user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [departmentsMenuOpen, setDepartmentsMenuOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [searchCategory, setSearchCategory] = useState("all");

  const searchContainerRef = useRef<HTMLDivElement>(null);
  const accountRef = useRef<HTMLDivElement>(null);

  // Close dropdowns on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(e.target as Node)
      ) {
        setIsSearchFocused(false);
      }
      if (accountRef.current && !accountRef.current.contains(e.target as Node)) {
        setAccountMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const navLinks = [
    { label: "Home", to: "/" },
    { label: "Shop", to: "/shop" },
    { label: "Deals", to: "/deals", badge: "HOT" },
    { label: "Architectural Systems", to: "/products" },
    { label: "About Us", to: "/about" },
    { label: "Contact Us", to: "/contact" },
    { label: "Blog", to: "/blogs" },
  ];

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    setIsSearchFocused(false);
    if (location.pathname === "/products") {
      navigate(trimmed ? `/products?q=${encodeURIComponent(trimmed)}` : "/products");
    } else {
      navigate(trimmed ? `/shop?q=${encodeURIComponent(trimmed)}` : "/shop");
    }
  };

  const filteredSuggestions = PREDICTIVE_SUGGESTIONS.filter((s) =>
    !searchQuery.trim() ||
    s.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    s.category.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <>
      <header className="sticky top-0 z-40 bg-white border-b border-slate-100 shadow-xs transition-all">
        {/* Marquee Top Promotional Ribbon */}
        <TopPromoRibbon />

        {/* Micro-Utility Bar (Matching Image 1 & 5 & 6) */}
        <div className="hidden lg:block bg-[#f8fafc] border-b border-slate-100 text-[11px] text-slate-600 py-1.5 px-4 sm:px-8">
          <div className="w-full max-w-[1720px] mx-auto flex items-center justify-between">
            <div className="flex items-center gap-6">
              <span className="flex items-center gap-1.5">
                <FiPhone className="text-[#0e4b5d]" />
                <span>Hotline: <strong className="text-slate-800">+94 11 286 7200</strong></span>
              </span>
              <span className="text-slate-300">|</span>
              <Link
                to="/deals"
                className="hover:text-[#0e4b5d] text-slate-600 no-underline inline-flex items-center gap-1 font-semibold"
              >
                <FiZap className="text-amber-500" />
                <span>Super Deals: 30% Off code FURNISH30</span>
              </Link>
            </div>

            <div className="flex items-center gap-5">
              <Link
                to="/track-order"
                className="hover:text-[#0e4b5d] text-slate-600 no-underline inline-flex items-center gap-1 font-semibold"
              >
                <FiTruck className="text-[#0e4b5d]" />
                <span>Track Your Order</span>
              </Link>

              <span className="text-slate-300">|</span>

              <div className="flex items-center gap-1">
                <span className="text-slate-400">Curr:</span>
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value as typeof currency)}
                  className="bg-transparent border-0 font-bold text-slate-700 cursor-pointer focus:outline-none"
                >
                  {SUPPORTED_CURRENCY_CODES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>

              <span className="text-slate-300">|</span>

              <Link
                to="/OrderCart"
                className="hover:text-[#0e4b5d] text-slate-600 no-underline font-semibold"
              >
                Quotation Cart
              </Link>
            </div>
          </div>
        </div>

        {/* Primary Navbar Header Zone */}
        <div className="w-full max-w-[1720px] mx-auto px-4 sm:px-6 md:px-8 lg:px-10 xl:px-12 h-16 sm:h-20 flex items-center justify-between gap-4 sm:gap-8">
          {/* Brand Wordmark Logo */}
          <NavLink
            to="/"
            aria-label="Perry Matilda Home"
            className="flex items-center gap-2 no-underline shrink-0 select-none group py-1"
          >
            <BrandLogo className="h-12 sm:h-16 w-auto transition-transform duration-200 group-hover:scale-[1.02]" />
          </NavLink>

          {/* Central AI-Powered Search Bar with Predictive Dropdown (Matching Image 1 & 5) */}
          <div
            ref={searchContainerRef}
            className="hidden md:flex flex-1 max-w-2xl relative"
          >
            <form
              onSubmit={handleSearchSubmit}
              className="w-full h-11 rounded-2xl border border-slate-200 bg-[#f8fafc] hover:border-slate-300 focus-within:border-[#0e4b5d] focus-within:ring-2 focus-within:ring-[#0e4b5d]/10 flex items-center transition-all overflow-hidden"
            >
              <select
                value={searchCategory}
                onChange={(e) => setSearchCategory(e.target.value)}
                className="h-full bg-slate-100/80 px-3 text-xs font-bold text-slate-700 border-r border-slate-200 focus:outline-none cursor-pointer shrink-0"
              >
                <option value="all">All Departments</option>
                <option value="sofas">Sofas &amp; Lounges</option>
                <option value="chairs">Chairs</option>
                <option value="tables">Tables</option>
                <option value="architectural">Architectural Systems</option>
                <option value="lighting">Lighting</option>
              </select>

              <div className="relative flex-1 flex items-center">
                <FiSearch className="absolute left-3.5 text-slate-400 text-sm" />
                <input
                  type="text"
                  value={searchQuery}
                  onFocus={() => setIsSearchFocused(true)}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search modern furniture, aluminium doors, partitions..."
                  className="w-full h-full pl-9 pr-8 text-xs sm:text-sm bg-transparent text-slate-900 placeholder-slate-400 focus:outline-none"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    className="absolute right-2 text-slate-400 hover:text-slate-600 text-xs p-1 cursor-pointer"
                  >
                    <FiX />
                  </button>
                )}
              </div>

              <button
                type="submit"
                className="h-full px-5 bg-[#0e4b5d] hover:bg-[#09323e] text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
              >
                <span>Search</span>
                <FiArrowRight className="text-xs" />
              </button>
            </form>

            {/* Predictive Search Suggestions Dropdown (Matching Image 5) */}
            {isSearchFocused && (
              <div className="absolute top-12 left-0 right-0 z-50 bg-white rounded-2xl shadow-xl border border-slate-200 p-3 space-y-2 animate-fadeIn">
                <div className="flex items-center justify-between px-2 pb-1 text-[11px] font-bold text-slate-400 uppercase tracking-wider border-b border-slate-100">
                  <span className="flex items-center gap-1">
                    <FiZap className="text-teal-600" />
                    <span>Predictive Search Suggestions</span>
                  </span>
                  <span>{filteredSuggestions.length} Results</span>
                </div>

                <div className="space-y-1">
                  {filteredSuggestions.map((item, idx) => (
                    <Link
                      key={idx}
                      to={item.link}
                      onClick={() => {
                        setSearchQuery(item.title);
                        setIsSearchFocused(false);
                      }}
                      className="flex items-center justify-between p-2 rounded-xl hover:bg-slate-50 text-xs no-underline text-slate-800 transition-colors"
                    >
                      <div className="flex items-center gap-2">
                        <FiSearch className="text-slate-400 text-xs" />
                        <span className="font-semibold">{item.title}</span>
                      </div>
                      <span className="text-[10px] uppercase font-bold text-teal-800 bg-teal-50 px-2 py-0.5 rounded">
                        {item.category}
                      </span>
                    </Link>
                  ))}
                </div>

                <div className="pt-1.5 border-t border-slate-100 flex items-center justify-between px-2 text-[11px]">
                  <Link
                    to="/deals"
                    onClick={() => setIsSearchFocused(false)}
                    className="text-[#0e4b5d] font-bold hover:underline no-underline"
                  >
                    View Flash Deals Collection →
                  </Link>
                  <button
                    type="button"
                    onClick={() => setIsSearchFocused(false)}
                    className="text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    Close
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Right Action Icons & Utilities */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {/* Mobile Touch Showcase Simulator Toggle */}
            <button
              type="button"
              onClick={() => setIsMobileDeviceSimulated(!isMobileDeviceSimulated)}
              className={`hidden xl:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer whitespace-nowrap ${
                isMobileDeviceSimulated
                  ? "bg-[#0e4b5d] text-white border-[#0e4b5d] shadow-sm"
                  : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
              }`}
              title="Toggle Mobile Touch Showcase Frame"
            >
              <FiSmartphone className="text-sm" />
              <span>Mobile Mode</span>
              {isMobileDeviceSimulated && <FiCheck className="text-xs ml-0.5" />}
            </button>

            {/* Wishlist Button */}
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

            {/* Shopping Bag Button with Total (Matching Image 1 & 5) */}
            <button
              type="button"
              onClick={() => setIsCartOpen(true)}
              className="relative h-10 px-3 rounded-full flex items-center gap-2 text-slate-800 bg-slate-50 hover:bg-slate-100 border border-slate-200 transition-colors cursor-pointer"
              aria-label="Shopping Cart"
            >
              <div className="relative">
                <FiShoppingBag className="text-lg text-[#0e4b5d]" />
                {cartCount > 0 && (
                  <span className="absolute -top-1.5 -right-2 min-w-4 h-4 px-1 rounded-full bg-[#0e4b5d] text-white text-[10px] font-bold flex items-center justify-center shadow-xs tabular-nums">
                    {cartCount}
                  </span>
                )}
              </div>
              <span className="hidden sm:inline text-xs font-bold tabular-nums">
                ${cartSubtotal.toLocaleString()}
              </span>
            </button>

            {/* Account Dropdown Menu (Matching Image 5) */}
            <div ref={accountRef} className="relative">
              <button
                type="button"
                onClick={() => setAccountMenuOpen(!accountMenuOpen)}
                className="w-10 h-10 rounded-full overflow-hidden border border-slate-200 flex items-center justify-center bg-slate-100 hover:ring-2 hover:ring-[#0e4b5d]/30 transition-all cursor-pointer"
                aria-label="Account Profile Menu"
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

              {accountMenuOpen && (
                <div className="absolute right-0 top-12 z-50 w-56 bg-white rounded-2xl shadow-xl border border-slate-200 py-2 animate-fadeIn text-xs">
                  <div className="px-4 py-2 border-b border-slate-100">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                      Signed in as
                    </span>
                    <span className="font-bold text-slate-900 truncate block">
                      {user?.name || "Guest Shopper"}
                    </span>
                  </div>

                  <div className="py-1">
                    <Link
                      to={isLoggedIn ? "/profile" : "/profile-login"}
                      onClick={() => setAccountMenuOpen(false)}
                      className="flex items-center gap-2.5 px-4 py-2 text-slate-700 hover:bg-slate-50 no-underline font-semibold"
                    >
                      <FiUser className="text-slate-400" />
                      <span>{isLoggedIn ? "User Account" : "Sign In / Register"}</span>
                    </Link>
                    <Link
                      to="/track-order"
                      onClick={() => setAccountMenuOpen(false)}
                      className="flex items-center gap-2.5 px-4 py-2 text-slate-700 hover:bg-slate-50 no-underline font-semibold"
                    >
                      <FiTruck className="text-slate-400" />
                      <span>Track Your Order</span>
                    </Link>
                    <Link
                      to="/OrderCart"
                      onClick={() => setAccountMenuOpen(false)}
                      className="flex items-center gap-2.5 px-4 py-2 text-slate-700 hover:bg-slate-50 no-underline font-semibold"
                    >
                      <FiShoppingBag className="text-slate-400" />
                      <span>Saved Carts &amp; Bag</span>
                    </Link>
                    <Link
                      to="/deals"
                      onClick={() => setAccountMenuOpen(false)}
                      className="flex items-center gap-2.5 px-4 py-2 text-amber-700 hover:bg-amber-50/50 no-underline font-semibold"
                    >
                      <FiZap className="text-amber-500" />
                      <span>Claim Promo Vouchers</span>
                    </Link>
                  </div>

                  {isLoggedIn && (
                    <div className="pt-1 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() => {
                          logout();
                          setAccountMenuOpen(false);
                        }}
                        className="w-full text-left flex items-center gap-2.5 px-4 py-2 text-red-600 hover:bg-red-50 cursor-pointer font-semibold border-0 bg-transparent"
                      >
                        <FiLogOut />
                        <span>Sign Out</span>
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Mobile Hamburger Toggle */}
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

        {/* Secondary Mega-Nav & Departments Bar (Desktop Only - Matching Image 1, 2, 5) */}
        <div className="hidden md:block bg-[#0c3c4b] text-white">
          <div className="w-full max-w-[1720px] mx-auto px-4 sm:px-6 md:px-8 lg:px-10 xl:px-12 h-11 flex items-center justify-between">
            <div className="flex items-center gap-6">
              {/* All Departments Button */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setDepartmentsMenuOpen(!departmentsMenuOpen)}
                  className="h-11 px-5 bg-[#00A88F] hover:bg-[#008f7a] text-white font-extrabold text-xs uppercase tracking-wider flex items-center gap-2 cursor-pointer transition-colors shadow-xs"
                >
                  <FiGrid className="text-sm" />
                  <span>All Departments</span>
                  <FiChevronDown
                    className={`transition-transform ${
                      departmentsMenuOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>

                {/* All Departments Mega Dropdown */}
                {departmentsMenuOpen && (
                  <div
                    onMouseLeave={() => setDepartmentsMenuOpen(false)}
                    className="absolute top-11 left-0 z-50 w-72 bg-white text-slate-900 rounded-b-2xl shadow-2xl border border-slate-200 py-3 animate-fadeIn"
                  >
                    <div className="px-4 py-1.5 text-[10px] font-extrabold text-slate-400 uppercase tracking-widest border-b border-slate-100">
                      Catalog Categories
                    </div>
                    {DEPARTMENTS.map((dept, i) => (
                      <Link
                        key={i}
                        to={dept.path}
                        onClick={() => setDepartmentsMenuOpen(false)}
                        className="px-4 py-2.5 flex items-center justify-between hover:bg-slate-50 transition-colors no-underline group"
                      >
                        <div>
                          <div className="text-xs font-bold text-slate-800 group-hover:text-[#0e4b5d]">
                            {dept.name}
                          </div>
                          <div className="text-[10px] text-slate-500 line-clamp-1">
                            {dept.desc}
                          </div>
                        </div>
                        <span className="text-[10px] font-bold text-teal-800 bg-teal-50 px-2 py-0.5 rounded-full shrink-0">
                          {dept.count}
                        </span>
                      </Link>
                    ))}
                  </div>
                )}
              </div>

              {/* Primary Nav Links */}
              <nav className="flex items-center gap-6 text-xs font-semibold text-white/90">
                {navLinks.map((link) => (
                  <NavLink
                    key={link.label}
                    to={link.to}
                    end={link.to === "/"}
                    className={({ isActive }) =>
                      `relative py-1 no-underline transition-colors whitespace-nowrap hover:text-white flex items-center gap-1.5 ${
                        isActive ? "text-[#67E8F9] font-bold" : "text-white/80"
                      }`
                    }
                  >
                    <span>{link.label}</span>
                    {link.badge && (
                      <span className="text-[9px] font-black uppercase px-1.5 py-0.2 rounded-full bg-red-500 text-white animate-pulse">
                        {link.badge}
                      </span>
                    )}
                  </NavLink>
                ))}
              </nav>
            </div>

            <div className="text-xs font-medium text-cyan-200/90 flex items-center gap-2">
              <FiTruck className="text-teal-400" />
              <span>Free Islandwide Delivery on Orders Over $100</span>
            </div>
          </div>
        </div>

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-slate-100 bg-white px-6 py-5 space-y-4 shadow-lg animate-fadeIn">
            {/* Mobile Search Bar */}
            <form onSubmit={handleSearchSubmit} className="flex gap-2">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search furniture, doors, glazing..."
                className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-800"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[#0e4b5d] text-white text-xs font-bold"
              >
                Go
              </button>
            </form>

            <div className="space-y-2">
              {navLinks.map((link) => (
                <NavLink
                  key={link.label}
                  to={link.to}
                  end={link.to === "/"}
                  onClick={() => setMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center justify-between text-sm font-semibold py-2 no-underline ${
                      isActive ? "text-[#0e4b5d] font-bold" : "text-slate-800 hover:text-[#0e4b5d]"
                    }`
                  }
                >
                  <span>{link.label}</span>
                  {link.badge && (
                    <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-red-500 text-white">
                      {link.badge}
                    </span>
                  )}
                </NavLink>
              ))}
              <NavLink
                to="/track-order"
                onClick={() => setMobileMenuOpen(false)}
                className="block text-sm font-semibold text-slate-800 hover:text-[#0e4b5d] py-2 no-underline"
              >
                Track Your Order
              </NavLink>
              <NavLink
                to="/OrderCart"
                onClick={() => setMobileMenuOpen(false)}
                className="block text-sm font-semibold text-slate-800 hover:text-[#0e4b5d] py-2 no-underline"
              >
                Quotation &amp; Order Cart
              </NavLink>
            </div>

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
