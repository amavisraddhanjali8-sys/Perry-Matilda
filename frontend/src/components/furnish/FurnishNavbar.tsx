import {
  useState,
  useMemo,
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  useRef,
  useEffect,
} from "react";
import { NavLink, useLocation, useNavigate, Link } from "react-router-dom";
import {
  FiSearch,
  FiHeart,
  FiShoppingBag,
  FiUser,
  FiMenu,
  FiX,
  FiArrowRight,
  FiTruck,
  FiChevronDown,
  FiChevronRight,
  FiZap,
  FiGrid,
  FiPhone,
  FiLogOut,
  FiMapPin,
  FiNavigation,
  FiCheck,
} from "react-icons/fi";
import { useFurniture } from "../../Context/useFurniture";
import { useAuth } from "../../Context/AuthContext";
import BrandLogo from "../BrandLogo";
import TopPromoRibbon from "./TopPromoRibbon";
import { SUPPORTED_CURRENCY_CODES } from "../../../../shared/currencyHelpers";
import { buildDeliveryArrivalLabel } from "../../../../shared/locationPricingHelpers";
import { getPrimaryNavLinks } from "../../../../shared/visitorAccessHelpers";
import {
  DEFAULT_SERVICE_DEFINITIONS,
  type ServiceDefinitionRecord,
} from "../../../../shared/serviceCentreHelpers";
import { fetchServiceCatalog } from "../../lib/serviceCentreApi";
import {
  buildGlobalSearchGroups,
  filterGlobalSearchGroups,
  isSearchGroupExpanded,
  type GlobalSearchGroupKey,
  type GlobalSearchListItem,
} from "../../../../shared/globalSearchListHelpers";

export default function FurnishNavbar() {
  const {
    products,
    designProducts,
    categories,
    promotions,
    campaigns,
    cartCount,
    cartSubtotal,
    formatPrice,
    wishlist,
    setIsCartOpen,
    setIsWishlistOpen,
    searchQuery,
    setSearchQuery,
    currency,
    setCurrency,
    customerLocation,
    locationZones,
    locationDetecting,
    isGeneralPriceFallback,
    isLocationModalOpen,
    setIsLocationModalOpen,
    detectLocationAuto,
    setManualLocation,
    clearLocationToGeneral,
  } = useFurniture();
  const { isLoggedIn, user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const liveCategories = useMemo(
    () =>
      [...categories]
        .filter((c) => c.isActive !== false)
        .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0)),
    [categories]
  );

  const [serviceItems, setServiceItems] = useState<ServiceDefinitionRecord[]>(
    () => DEFAULT_SERVICE_DEFINITIONS
  );
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [expandedSearchGroups, setExpandedSearchGroups] = useState<
    Partial<Record<GlobalSearchGroupKey, boolean>>
  >({ categories: true });
  const [highlightedSearchIdx, setHighlightedSearchIdx] = useState(-1);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [categoriesMenuOpen, setCategoriesMenuOpen] = useState(false);
  const [activeHoverCategorySlug, setActiveHoverCategorySlug] = useState<string>("");
  const [mobileExpandedCats, setMobileExpandedCats] = useState<Record<string, boolean>>({});
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [searchCategory, setSearchCategory] = useState("all");
  const [manualCityInput, setManualCityInput] = useState("");
  const [manualPostalInput, setManualPostalInput] = useState("");
  const [locationNotice, setLocationNotice] = useState("");

  const searchContainerRef = useRef<HTMLDivElement>(null);
  const accountRef = useRef<HTMLDivElement>(null);
  const categoriesMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let alive = true;
    fetchServiceCatalog()
      .then((list) => {
        if (alive && Array.isArray(list) && list.length > 0) {
          setServiceItems(list);
        }
      })
      .catch(() => {
        // Keep built-in service catalog list available offline
      });
    return () => {
      alive = false;
    };
  }, []);

  const activeDropdownCategory = useMemo(() => {
    if (liveCategories.length === 0) return null;
    return (
      liveCategories.find((c) => c.slug === activeHoverCategorySlug) || liveCategories[0]
    );
  }, [liveCategories, activeHoverCategorySlug]);

  // Close dropdowns on outside click or Escape key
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
      if (
        categoriesMenuRef.current &&
        !categoriesMenuRef.current.contains(e.target as Node)
      ) {
        setCategoriesMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setCategoriesMenuOpen(false);
        setAccountMenuOpen(false);
        setIsSearchFocused(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const navLinks = useMemo(
    () => getPrimaryNavLinks(isLoggedIn, user?.role),
    [isLoggedIn, user?.role]
  );

  const allSearchGroups = useMemo(
    () =>
      buildGlobalSearchGroups({
        categories: liveCategories,
        products,
        designProducts,
        services: serviceItems,
        campaigns,
        promotions,
        isLoggedIn,
      }),
    [liveCategories, products, designProducts, serviceItems, campaigns, promotions, isLoggedIn]
  );

  const filteredSearchGroups = useMemo(
    () => filterGlobalSearchGroups(allSearchGroups, searchQuery, searchCategory),
    [allSearchGroups, searchQuery, searchCategory]
  );

  const visibleSelectableItems = useMemo(() => {
    const flat: GlobalSearchListItem[] = [];
    for (const group of filteredSearchGroups) {
      if (isSearchGroupExpanded(group.key, expandedSearchGroups, searchQuery, searchCategory)) {
        flat.push(...group.items);
      }
    }
    return flat;
  }, [filteredSearchGroups, expandedSearchGroups, searchQuery, searchCategory]);

  const toggleSearchGroup = (groupKey: GlobalSearchGroupKey) => {
    setExpandedSearchGroups((prev) => ({
      ...prev,
      [groupKey]: !prev[groupKey],
    }));
    setHighlightedSearchIdx(-1);
  };

  const handleSelectSearchItem = (item: GlobalSearchListItem) => {
    setSearchQuery(item.label);
    setIsSearchFocused(false);
    setMobileMenuOpen(false);
    setHighlightedSearchIdx(-1);
    navigate(item.to);
  };

  const handleSearchKeyDown = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!isSearchFocused) {
        setIsSearchFocused(true);
        return;
      }
      if (visibleSelectableItems.length > 0) {
        setHighlightedSearchIdx((prev) =>
          prev < visibleSelectableItems.length - 1 ? prev + 1 : 0
        );
      }
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (visibleSelectableItems.length > 0) {
        setHighlightedSearchIdx((prev) =>
          prev > 0 ? prev - 1 : visibleSelectableItems.length - 1
        );
      }
    } else if (e.key === "Enter" && isSearchFocused && highlightedSearchIdx >= 0) {
      const chosen = visibleSelectableItems[highlightedSearchIdx];
      if (chosen) {
        e.preventDefault();
        handleSelectSearchItem(chosen);
      }
    } else if (e.key === "Escape") {
      setIsSearchFocused(false);
      setHighlightedSearchIdx(-1);
    }
  };

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    setIsSearchFocused(false);
    setMobileMenuOpen(false);
    setHighlightedSearchIdx(-1);

    if (trimmed) {
      const exactMatch = filteredSearchGroups
        .flatMap((g) => g.items)
        .find((item) => item.label.toLowerCase() === trimmed.toLowerCase());
      if (exactMatch) {
        navigate(exactMatch.to);
        return;
      }
    }

    if (searchCategory === "services") {
      navigate(trimmed ? `/services?q=${encodeURIComponent(trimmed)}` : "/services");
      return;
    }
    if (searchCategory === "deals") {
      navigate("/deals");
      return;
    }
    if (searchCategory === "categories") {
      navigate("/categories");
      return;
    }

    const params = new URLSearchParams();
    if (trimmed) params.set("q", trimmed);
    if (
      searchCategory &&
      searchCategory !== "all" &&
      searchCategory !== "products" &&
      searchCategory !== "pages"
    ) {
      params.set("category", searchCategory);
    }
    const qs = params.toString();
    if (location.pathname === "/categories" || location.pathname === "/products") {
      navigate(qs ? `/shop?${qs}` : "/shop");
    } else {
      navigate(qs ? `/shop?${qs}` : "/shop");
    }
  };

  return (
    <>
      <header className="relative z-50 bg-white border-b border-slate-100 shadow-xs transition-all">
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
        <div className="w-full max-w-[1720px] mx-auto px-4 sm:px-6 md:px-8 lg:px-10 xl:px-12 h-16 sm:h-20 flex items-center justify-between gap-3 sm:gap-6">
          {/* Brand Wordmark Logo + Deliver To Location Trigger */}
          <div className="flex items-center gap-3 shrink-0">
            <NavLink
              to="/"
              aria-label="Perry Matilda Home"
              className="flex items-center gap-2 no-underline shrink-0 select-none group py-1"
            >
              <BrandLogo className="h-12 sm:h-16 w-auto transition-transform duration-200 group-hover:scale-[1.02]" />
            </NavLink>

            <button
              type="button"
              onClick={() => {
                setLocationNotice("");
                setIsLocationModalOpen(true);
              }}
              className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-transparent hover:border-slate-200 hover:bg-slate-50 text-left transition-colors cursor-pointer"
              title="Change delivery location and regional prices"
            >
              <FiMapPin className="text-[#0e4b5d] text-base shrink-0 mt-0.5" />
              <div className="leading-tight">
                <div className="text-[10px] text-slate-500 font-medium">
                  {isGeneralPriceFallback ? "Showing" : "Deliver to"}
                </div>
                <div className="text-xs font-bold text-slate-900 max-w-[140px] truncate">
                  {isGeneralPriceFallback
                    ? "General Price"
                    : customerLocation?.label || customerLocation?.city || "Sri Lanka"}
                </div>
              </div>
            </button>
          </div>

          {/* Global Search Bar with Simple All-Lists Dropdown */}
          <div
            ref={searchContainerRef}
            className="hidden md:flex flex-1 max-w-2xl relative"
          >
            <form
              onSubmit={handleSearchSubmit}
              className="w-full h-11 rounded-none border border-neutral-300 bg-white hover:border-neutral-500 focus-within:border-neutral-950 flex items-center transition-colors overflow-hidden"
            >
              <select
                value={searchCategory}
                onChange={(e) => {
                  setSearchCategory(e.target.value);
                  setIsSearchFocused(true);
                  setHighlightedSearchIdx(-1);
                }}
                aria-label="Filter search list"
                data-testid="global-search-scope"
                className="h-full bg-neutral-100 px-3 text-xs font-bold text-neutral-800 border-r border-neutral-300 focus:outline-none cursor-pointer shrink-0 max-w-[148px]"
              >
                <option value="all">All</option>
                <option value="categories">Categories</option>
                <option value="products">Products</option>
                <option value="services">Services</option>
                <option value="deals">Deals</option>
                <option value="pages">Pages</option>
                {liveCategories.length > 0 && (
                  <optgroup label="Collections">
                    {liveCategories.map((cat) => (
                      <option key={cat.CategoryID || cat.slug} value={cat.slug}>
                        {cat.name}
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>

              <div className="relative flex-1 flex items-center">
                <FiSearch className="absolute left-3.5 text-neutral-400 text-sm pointer-events-none" />
                <input
                  type="text"
                  role="combobox"
                  aria-autocomplete="list"
                  aria-expanded={isSearchFocused}
                  aria-controls="global-search-listbox"
                  data-testid="global-search-input"
                  value={searchQuery}
                  onFocus={() => setIsSearchFocused(true)}
                  onClick={() => setIsSearchFocused(true)}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setIsSearchFocused(true);
                    setHighlightedSearchIdx(-1);
                  }}
                  onKeyDown={handleSearchKeyDown}
                  placeholder="Search all lists..."
                  className="w-full h-full pl-9 pr-14 text-xs sm:text-sm bg-transparent text-neutral-950 placeholder-neutral-400 focus:outline-none"
                />
                {searchQuery && (
                  <button
                    type="button"
                    aria-label="Clear search"
                    onClick={() => {
                      setSearchQuery("");
                      setHighlightedSearchIdx(-1);
                    }}
                    className="no-btn-fx absolute right-8 text-neutral-400 hover:text-neutral-700 text-xs p-1 cursor-pointer bg-transparent border-0"
                  >
                    <FiX />
                  </button>
                )}
                <button
                  type="button"
                  aria-label={isSearchFocused ? "Hide search list" : "Show search list"}
                  data-testid="global-search-toggle"
                  onClick={() => setIsSearchFocused((open) => !open)}
                  className="no-btn-fx absolute right-2 text-neutral-500 hover:text-neutral-950 p-1 cursor-pointer bg-transparent border-0"
                >
                  <FiChevronDown
                    className={`text-sm transition-transform duration-150 ${
                      isSearchFocused ? "rotate-180" : ""
                    }`}
                  />
                </button>
              </div>

              <button
                type="submit"
                className="no-btn-fx h-full px-5 bg-neutral-950 hover:bg-[#0e4b5d] text-white text-[11px] font-extrabold uppercase tracking-[0.14em] flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 border-0"
              >
                <span>Search</span>
                <FiArrowRight className="text-xs" />
              </button>
            </form>

            {/* Simple All-Lists Collapsible Dropdown */}
            {isSearchFocused && (
              <div
                id="global-search-listbox"
                role="listbox"
                aria-label="Search all lists"
                data-testid="global-search-dropdown"
                className="absolute top-full left-0 right-0 mt-1 z-50 bg-white rounded-none shadow-xl border border-neutral-300 max-h-[460px] overflow-y-auto divide-y divide-neutral-200"
              >
                {filteredSearchGroups.length === 0 ? (
                  <div className="px-4 py-3 text-xs text-neutral-500">No matches</div>
                ) : (
                  (() => {
                    let runningIndex = 0;
                    return filteredSearchGroups.map((group) => {
                      const expanded = isSearchGroupExpanded(
                        group.key,
                        expandedSearchGroups,
                        searchQuery,
                        searchCategory
                      );
                      const autoLocked =
                        searchQuery.trim().length > 0 || searchCategory !== "all";

                      return (
                        <div key={group.key}>
                          <button
                            type="button"
                            data-testid={`global-search-group-${group.key}`}
                            aria-expanded={expanded}
                            onClick={() => {
                              if (!autoLocked) {
                                toggleSearchGroup(group.key);
                              }
                            }}
                            className={`no-btn-fx w-full px-3.5 py-2.5 bg-neutral-50 hover:bg-neutral-100 flex items-center justify-between text-left border-0 transition-colors ${
                              autoLocked ? "cursor-default" : "cursor-pointer"
                            }`}
                          >
                            <span className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-neutral-800 flex items-center gap-2">
                              <span>{group.label}</span>
                              <span className="text-[10px] font-semibold text-neutral-400 tabular-nums">
                                {group.items.length}
                              </span>
                            </span>
                            <FiChevronDown
                              className={`text-xs text-neutral-500 transition-transform duration-150 ${
                                expanded ? "rotate-180" : ""
                              }`}
                            />
                          </button>

                          {expanded && (
                            <div className="py-1 bg-white">
                              {group.items.map((item) => {
                                const currentIdx = runningIndex;
                                runningIndex += 1;
                                const isHighlighted = currentIdx === highlightedSearchIdx;
                                return (
                                  <button
                                    key={item.id}
                                    type="button"
                                    role="option"
                                    aria-selected={isHighlighted}
                                    onMouseEnter={() => setHighlightedSearchIdx(currentIdx)}
                                    onClick={() => handleSelectSearchItem(item)}
                                    className={`no-btn-fx w-full px-4 py-2 text-left text-xs border-0 flex items-center justify-between cursor-pointer transition-colors ${
                                      isHighlighted
                                        ? "bg-neutral-950 text-white font-semibold"
                                        : "bg-white text-neutral-800 font-medium hover:bg-neutral-100 hover:text-neutral-950"
                                    }`}
                                  >
                                    <span className="truncate">{item.label}</span>
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    });
                  })()
                )}
              </div>
            )}
          </div>

          {/* Right Action Icons & Utilities */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">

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
                {formatPrice(cartSubtotal)}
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
                      to={isLoggedIn ? "/profile" : "/visitor-lounge"}
                      onClick={() => setAccountMenuOpen(false)}
                      className="flex items-center gap-2.5 px-4 py-2 text-slate-700 hover:bg-slate-50 no-underline font-semibold"
                    >
                      <FiUser className="text-slate-400" />
                      <span>{isLoggedIn ? "User Account" : "Visitor Lounge (Client / Supplier)"}</span>
                    </Link>
                    {!isLoggedIn && (
                      <Link
                        to="/profile-login"
                        onClick={() => setAccountMenuOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2 text-[#0c3c4b] hover:bg-slate-50 no-underline font-semibold"
                      >
                        <FiArrowRight className="text-[#00A88F]" />
                        <span>Sign In / Register</span>
                      </Link>
                    )}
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
              {/* Categories Dropdown Button (Live Categories & Subcategories) */}
              <div
                ref={categoriesMenuRef}
                className="relative"
                onMouseLeave={() => setCategoriesMenuOpen(false)}
              >
                <button
                  type="button"
                  aria-expanded={categoriesMenuOpen}
                  aria-haspopup="menu"
                  onClick={() => setCategoriesMenuOpen((prev) => !prev)}
                  onMouseEnter={() => {
                    setCategoriesMenuOpen(true);
                    if (!activeHoverCategorySlug && liveCategories[0]) {
                      setActiveHoverCategorySlug(liveCategories[0].slug);
                    }
                  }}
                  className="h-11 px-5 bg-[#00A88F] hover:bg-[#008f7a] text-white font-extrabold text-xs uppercase tracking-wider flex items-center gap-2 cursor-pointer transition-colors shadow-xs border-0"
                >
                  <FiGrid className="text-sm" />
                  <span>Categories</span>
                  <FiChevronDown
                    className={`transition-transform duration-200 ${
                      categoriesMenuOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>

                {/* Live Categories & Subcategories Mega Dropdown */}
                {categoriesMenuOpen && (
                  <div
                    role="menu"
                    aria-label="All categories and subcategories"
                    className="absolute top-11 left-0 z-[60] w-[560px] max-w-[92vw] bg-white text-slate-900 rounded-b-2xl shadow-2xl border border-slate-200 overflow-hidden opacity-100"
                  >
                    {liveCategories.length === 0 ? (
                      <div className="p-5 text-xs text-slate-500">
                        No categories available yet.
                      </div>
                    ) : (
                      <div className="grid grid-cols-12 min-h-[240px] max-h-[420px] bg-white">
                        {/* Left Column: All Categories */}
                        <div className="col-span-5 border-r border-slate-200 bg-[#f8fafc] py-2 overflow-y-auto">
                          <div className="px-4 py-1.5 text-[10px] font-extrabold text-slate-500 uppercase tracking-widest">
                            Categories
                          </div>
                          {liveCategories.map((cat) => {
                            const isActive =
                              activeDropdownCategory?.slug === cat.slug;
                            const subCount = (cat.subcategories || []).length;
                            return (
                              <Link
                                key={cat.CategoryID || cat.slug}
                                to={`/categories/${encodeURIComponent(cat.slug)}`}
                                onMouseEnter={() =>
                                  setActiveHoverCategorySlug(cat.slug)
                                }
                                onFocus={() =>
                                  setActiveHoverCategorySlug(cat.slug)
                                }
                                onClick={() => setCategoriesMenuOpen(false)}
                                className={`px-4 py-2.5 flex items-center justify-between gap-2 text-xs no-underline transition-colors ${
                                  isActive
                                    ? "bg-white !text-[#0c3c4b] font-bold shadow-2xs"
                                    : "!text-slate-700 hover:bg-white/80 hover:!text-[#0c3c4b] font-semibold"
                                }`}
                              >
                                <span className="truncate">{cat.name}</span>
                                <span className="inline-flex items-center gap-1 shrink-0">
                                  {subCount > 0 && (
                                    <span
                                      className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full tabular-nums ${
                                        isActive
                                          ? "bg-teal-50 text-[#0c3c4b]"
                                          : "bg-slate-200/80 text-slate-600"
                                      }`}
                                    >
                                      {subCount}
                                    </span>
                                  )}
                                  <FiChevronRight
                                    className={`text-xs ${
                                      isActive
                                        ? "text-[#00A88F]"
                                        : "text-slate-400"
                                    }`}
                                  />
                                </span>
                              </Link>
                            );
                          })}
                        </div>

                        {/* Right Column: Subcategories for Active Category */}
                        <div className="col-span-7 p-4 flex flex-col justify-between overflow-y-auto bg-white">
                          {activeDropdownCategory && (
                            <div className="space-y-3">
                              <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
                                <Link
                                  to={`/categories/${encodeURIComponent(
                                    activeDropdownCategory.slug
                                  )}`}
                                  onClick={() => setCategoriesMenuOpen(false)}
                                  className="text-sm font-extrabold !text-slate-900 hover:!text-[#0c3c4b] no-underline"
                                >
                                  {activeDropdownCategory.name}
                                </Link>
                                <Link
                                  to={`/categories/${encodeURIComponent(
                                    activeDropdownCategory.slug
                                  )}`}
                                  onClick={() => setCategoriesMenuOpen(false)}
                                  className="text-[11px] font-bold !text-[#00A88F] hover:!text-[#0c3c4b] no-underline whitespace-nowrap"
                                >
                                  View all →
                                </Link>
                              </div>

                              {(activeDropdownCategory.subcategories || [])
                                .length > 0 ? (
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                                  {(
                                    activeDropdownCategory.subcategories || []
                                  ).map((sub) => (
                                    <Link
                                      key={sub.id || sub.slug}
                                      to={`/categories/${encodeURIComponent(
                                        activeDropdownCategory.slug
                                      )}?sub=${encodeURIComponent(sub.slug)}`}
                                      onClick={() =>
                                        setCategoriesMenuOpen(false)
                                      }
                                      className="px-3 py-2 rounded-xl text-xs font-semibold !text-slate-700 hover:!text-[#0c3c4b] hover:bg-teal-50/80 transition-colors no-underline flex items-center justify-between gap-2 group"
                                    >
                                      <span className="truncate">
                                        {sub.name}
                                      </span>
                                      <FiArrowRight className="text-[11px] text-slate-300 group-hover:text-[#00A88F] shrink-0 transition-colors" />
                                    </Link>
                                  ))}
                                </div>
                              ) : (
                                <Link
                                  to={`/categories/${encodeURIComponent(
                                    activeDropdownCategory.slug
                                  )}`}
                                  onClick={() => setCategoriesMenuOpen(false)}
                                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-50 hover:bg-teal-50 text-xs font-semibold !text-[#0c3c4b] no-underline transition-colors"
                                >
                                  <span>
                                    Explore {activeDropdownCategory.name}
                                  </span>
                                  <FiArrowRight className="text-xs" />
                                </Link>
                              )}
                            </div>
                          )}

                          <div className="pt-3 mt-4 border-t border-slate-100 flex items-center justify-between gap-3 text-[11px]">
                            <Link
                              to="/categories"
                              onClick={() => setCategoriesMenuOpen(false)}
                              className="font-bold !text-[#0c3c4b] hover:!text-[#00A88F] no-underline"
                            >
                              All Categories →
                            </Link>
                            <Link
                              to="/shop"
                              onClick={() => setCategoriesMenuOpen(false)}
                              className="font-semibold !text-slate-600 hover:!text-slate-900 no-underline"
                            >
                              Shop Catalog
                            </Link>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Primary Nav Links */}
              <nav className="flex items-center gap-6 text-xs font-semibold">
                {navLinks.map((link) => (
                  <NavLink
                    key={link.label}
                    to={link.to}
                    end={link.to === "/"}
                    className={({ isActive }) =>
                      `relative py-1 no-underline transition-colors whitespace-nowrap hover:!text-white flex items-center gap-1.5 ${
                        isActive ? "!text-[#67E8F9] font-bold" : "!text-white/90"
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
              <span>Free Islandwide Delivery on Orders Over LKR 45,000</span>
            </div>
          </div>
        </div>

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-slate-100 bg-white px-6 py-5 space-y-4 shadow-lg animate-fadeIn">
            {/* Mobile Search Bar with Simple All-Lists Dropdown */}
            <div className="space-y-2">
              <form onSubmit={handleSearchSubmit} className="flex gap-2">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search all lists..."
                  className="w-full px-3.5 py-2 rounded-none bg-white border border-neutral-300 text-xs text-neutral-900 focus:outline-none focus:border-neutral-950"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-none bg-neutral-950 text-white text-[11px] font-extrabold uppercase tracking-[0.14em] border-0 cursor-pointer"
                >
                  Go
                </button>
              </form>

              <div className="border border-neutral-200 bg-white max-h-64 overflow-y-auto divide-y divide-neutral-200">
                {filteredSearchGroups.length === 0 ? (
                  <div className="px-3 py-2 text-xs text-neutral-500">No matches</div>
                ) : (
                  filteredSearchGroups.map((group) => {
                    const expanded = isSearchGroupExpanded(
                      group.key,
                      expandedSearchGroups,
                      searchQuery,
                      searchCategory
                    );
                    const autoLocked =
                      searchQuery.trim().length > 0 || searchCategory !== "all";
                    return (
                      <div key={`mob-${group.key}`}>
                        <button
                          type="button"
                          onClick={() => {
                            if (!autoLocked) toggleSearchGroup(group.key);
                          }}
                          className="no-btn-fx w-full px-3 py-2 bg-neutral-50 flex items-center justify-between text-left border-0 cursor-pointer"
                        >
                          <span className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-neutral-800 flex items-center gap-1.5">
                            <span>{group.label}</span>
                            <span className="text-[10px] font-semibold text-neutral-400 tabular-nums">
                              {group.items.length}
                            </span>
                          </span>
                          <FiChevronDown
                            className={`text-xs text-neutral-500 transition-transform ${
                              expanded ? "rotate-180" : ""
                            }`}
                          />
                        </button>
                        {expanded && (
                          <div className="py-0.5 bg-white">
                            {group.items.map((item) => (
                              <button
                                key={`mob-${item.id}`}
                                type="button"
                                onClick={() => handleSelectSearchItem(item)}
                                className="no-btn-fx w-full px-3.5 py-1.5 text-left text-xs font-medium text-neutral-800 hover:bg-neutral-100 bg-white border-0 cursor-pointer block truncate"
                              >
                                {item.label}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Mobile Expandable Categories & Subcategories */}
            {liveCategories.length > 0 && (
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-1.5">
                <div className="flex items-center justify-between px-1 pb-1">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                    Categories
                  </span>
                  <Link
                    to="/categories"
                    onClick={() => setMobileMenuOpen(false)}
                    className="text-[11px] font-bold text-[#0c3c4b] no-underline"
                  >
                    All →
                  </Link>
                </div>
                {liveCategories.map((cat) => {
                  const subs = cat.subcategories || [];
                  const expanded = Boolean(mobileExpandedCats[cat.slug]);
                  return (
                    <div key={cat.CategoryID || cat.slug} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg bg-white border border-slate-100">
                        <Link
                          to={`/categories/${encodeURIComponent(cat.slug)}`}
                          onClick={() => setMobileMenuOpen(false)}
                          className="text-xs font-bold !text-slate-800 hover:!text-[#0c3c4b] no-underline flex-1 truncate"
                        >
                          {cat.name}
                        </Link>
                        {subs.length > 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              setMobileExpandedCats((prev) => ({
                                ...prev,
                                [cat.slug]: !prev[cat.slug],
                              }))
                            }
                            aria-label={`Toggle ${cat.name} subcategories`}
                            className="p-1 text-slate-500 hover:text-[#0c3c4b] cursor-pointer bg-transparent border-0"
                          >
                            <FiChevronDown
                              className={`text-xs transition-transform ${
                                expanded ? "rotate-180" : ""
                              }`}
                            />
                          </button>
                        )}
                      </div>
                      {expanded && subs.length > 0 && (
                        <div className="pl-3 flex flex-wrap gap-1.5 pb-1">
                          {subs.map((sub) => (
                            <Link
                              key={sub.id || sub.slug}
                              to={`/categories/${encodeURIComponent(
                                cat.slug
                              )}?sub=${encodeURIComponent(sub.slug)}`}
                              onClick={() => setMobileMenuOpen(false)}
                              className="px-2.5 py-1 rounded-full bg-white border border-slate-200 text-[11px] font-semibold !text-slate-700 hover:border-[#0c3c4b] hover:!text-[#0c3c4b] no-underline"
                            >
                              {sub.name}
                            </Link>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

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
                  setIsLocationModalOpen(true);
                  setMobileMenuOpen(false);
                }}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0e4b5d] cursor-pointer"
              >
                <FiMapPin />
                <span>
                  {isGeneralPriceFallback
                    ? "General Price (Set Location)"
                    : `Deliver to ${customerLocation?.label || customerLocation?.city}`}
                </span>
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

      {/* Location Tracking & Regional Pricing Modal */}
      {isLocationModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 animate-fadeIn">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 bg-[#0e4b5d] text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FiMapPin className="text-cyan-300" />
                <div>
                  <h3 className="text-sm font-bold m-0">Choose your delivery location</h3>
                  <p className="text-[11px] text-cyan-100/90 m-0">
                    Prices, shipping fees, and delivery dates update by region.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsLocationModalOpen(false)}
                className="p-1.5 rounded-full hover:bg-white/15 text-white cursor-pointer border-0 bg-transparent"
                aria-label="Close location picker"
              >
                <FiX />
              </button>
            </div>

            <div className="p-5 space-y-4">
              {/* Active Status Banner */}
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3 text-xs">
                <div>
                  <div className="text-[11px] font-semibold text-slate-500">Current pricing mode</div>
                  <div className="font-bold text-slate-900 mt-0.5">
                    {isGeneralPriceFallback
                      ? "General Price (Standard Catalog Rate)"
                      : `${customerLocation?.label || customerLocation?.city}${customerLocation?.country ? `, ${customerLocation.country}` : ""}`}
                  </div>
                </div>
                {!isGeneralPriceFallback && (
                  <button
                    type="button"
                    onClick={() => {
                      clearLocationToGeneral();
                      setLocationNotice("Location cleared — showing General Price.");
                    }}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-[11px] font-bold text-slate-700 hover:bg-white cursor-pointer"
                  >
                    Use General Price
                  </button>
                )}
              </div>

              {/* GPS / Auto Detect */}
              <button
                type="button"
                disabled={locationDetecting}
                onClick={async () => {
                  setLocationNotice("");
                  await detectLocationAuto(true);
                  setLocationNotice(
                    "If location access is unavailable or blocked, prices automatically stay on General Price."
                  );
                }}
                className="w-full py-2.5 px-4 rounded-none bg-neutral-950 hover:bg-[#0e4b5d] text-white text-[11px] font-extrabold uppercase tracking-[0.14em] flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
              >
                <FiNavigation />
                <span>{locationDetecting ? "Detecting location..." : "Auto-detect my location"}</span>
              </button>

              {locationNotice && (
                <p className="text-[11px] text-slate-600 bg-teal-50/60 border border-teal-100 rounded-lg px-3 py-2 m-0">
                  {locationNotice}
                </p>
              )}

              {/* Quick Zones Selector */}
              <div className="space-y-2">
                <div className="text-xs font-bold text-slate-700">Or select a delivery region</div>
                <div className="max-h-48 overflow-y-auto space-y-1.5 pr-1">
                  {locationZones
                    .filter((z) => z.isActive !== false)
                    .map((zone) => {
                      const active = !isGeneralPriceFallback && customerLocation?.zoneKey === zone.zoneKey;
                      return (
                        <button
                          key={zone.zoneKey}
                          type="button"
                          onClick={async () => {
                            await setManualLocation({
                              city: zone.cities[0] || zone.name,
                              region: zone.region,
                              country: zone.country,
                              zoneKey: zone.zoneKey,
                              label: zone.cities[0] || zone.name,
                            });
                            setIsLocationModalOpen(false);
                          }}
                          className={`w-full text-left p-2.5 rounded-xl border transition-colors flex items-center justify-between gap-2 cursor-pointer ${
                            active
                              ? "border-[#0e4b5d] bg-[#0e4b5d]/5"
                              : "border-slate-200 hover:border-slate-300 bg-white"
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                              <span>{zone.name}</span>
                              {active && <FiCheck className="text-[#00A88F]" />}
                            </div>
                            <div className="text-[11px] text-slate-500 truncate">
                              {zone.cities.slice(0, 4).join(", ")} · Est. {buildDeliveryArrivalLabel(zone.estimatedDays)}
                            </div>
                          </div>
                          <span className="text-[11px] font-bold text-[#0e4b5d] shrink-0">
                            {formatPrice(zone.shippingFeeUsd)} ship
                          </span>
                        </button>
                      );
                    })}
                </div>
              </div>

              {/* Manual City / Postal Code Input */}
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!manualCityInput.trim() && !manualPostalInput.trim()) return;
                  await setManualLocation({
                    city: manualCityInput.trim(),
                    postalCode: manualPostalInput.trim() || undefined,
                  });
                  setManualCityInput("");
                  setManualPostalInput("");
                  setIsLocationModalOpen(false);
                }}
                className="pt-3 border-t border-slate-100 space-y-2"
              >
                <div className="text-xs font-bold text-slate-700">Or enter city / postal code</div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={manualCityInput}
                    onChange={(e) => setManualCityInput(e.target.value)}
                    placeholder="City (e.g. Colombo, Kandy)"
                    className="flex-1 px-3 py-2 rounded-lg border border-slate-200 text-xs text-slate-900 focus:outline-none focus:border-[#0e4b5d]"
                  />
                  <input
                    type="text"
                    value={manualPostalInput}
                    onChange={(e) => setManualPostalInput(e.target.value)}
                    placeholder="Postal"
                    className="w-24 px-3 py-2 rounded-lg border border-slate-200 text-xs text-slate-900 focus:outline-none focus:border-[#0e4b5d]"
                  />
                  <button
                    type="submit"
                    className="px-3.5 py-2 rounded-lg bg-[#0e4b5d] hover:bg-[#09323e] text-white text-xs font-bold cursor-pointer shrink-0"
                  >
                    Apply
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
