import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  ArrowRight,
  ArrowUpDown,
  Bookmark,
  Check,
  ChevronDown,
  FileText,
  Filter,
  RotateCcw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  X,
} from "lucide-react";
import PageMetadata from "../components/PageMetadata";
import ServiceCard from "../components/services/ServiceCard";
import { RequestStatusBadge } from "../components/services/ServiceStatusBadge";
import ServicesHeroMediaBanner from "../components/services/ServicesHeroMediaBanner";
import { useAuth } from "../Context/AuthContext";
import {
  fetchServiceCatalog,
  readSavedServiceDrafts,
  type SavedServiceDraftRef,
} from "../lib/serviceCentreApi";
import {
  SERVICE_DIVISIONS,
  SERVICE_DIVISION_CODES,
  type ServiceDivisionCode,
} from "../../../shared/formEngine/types";
import type { ServiceDefinitionRecord } from "../../../shared/serviceCentreHelpers";
import {
  SERVICE_REQUIREMENT_FILTERS,
  extractUniqueCategories,
  filterAndSortServices,
  type ServiceRequirementType,
  type ServiceSortMode,
} from "../../../shared/serviceDiscoveryHelpers";
import {
  filterSimpleServiceList,
  getCompactServiceLabel,
} from "../../../shared/serviceSearchListHelpers";

export default function ServicesCentre() {
  const { isLoggedIn } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialDivision = (searchParams.get("division") || searchParams.get("category") || "ALL").toUpperCase();
  const initialQuery = searchParams.get("q") || "";

  const [services, setServices] = useState<ServiceDefinitionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [query, setQuery] = useState(initialQuery);
  const [activeDivision, setActiveDivision] = useState<string>(initialDivision);
  const [activeServiceCategory, setActiveServiceCategory] = useState<string>("ALL");
  const [requirementType, setRequirementType] = useState<ServiceRequirementType>("ALL");
  const [sortBy, setSortBy] = useState<ServiceSortMode>("RECOMMENDED");
  const [resumeRefInput, setResumeRefInput] = useState("");
  const [savedDrafts] = useState<SavedServiceDraftRef[]>(() => readSavedServiceDrafts());
  const [filterDrawerOpen, setFilterDrawerOpen] = useState(false);
  const [searchListOpen, setSearchListOpen] = useState(false);
  const [highlightedIdx, setHighlightedIdx] = useState(-1);
  const searchBoxRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!filterDrawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setFilterDrawerOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [filterDrawerOpen]);

  useEffect(() => {
    if (!searchListOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setSearchListOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [searchListOpen]);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setErrorMsg("");
    fetchServiceCatalog({})
      .then((list) => {
        if (alive) setServices(list);
      })
      .catch((err) => {
        if (alive) {
          setErrorMsg(err instanceof Error ? err.message : "Could not load services right now.");
        }
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  const handleDivisionChange = (divCode: string) => {
    setActiveDivision(divCode);
    const next = new URLSearchParams(searchParams);
    if (divCode === "ALL") {
      next.delete("division");
      next.delete("category");
    } else {
      next.set("division", divCode);
    }
    setSearchParams(next, { replace: true });
  };

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    setSearchListOpen(false);
    const next = new URLSearchParams(searchParams);
    if (query.trim()) next.set("q", query.trim());
    else next.delete("q");
    setSearchParams(next, { replace: true });
  };

  const handleSelectServiceOption = (service: ServiceDefinitionRecord) => {
    const label = getCompactServiceLabel(service.title);
    setQuery(label);
    setSearchListOpen(false);
    setHighlightedIdx(-1);
    const next = new URLSearchParams(searchParams);
    next.set("q", label);
    setSearchParams(next, { replace: true });
  };

  const handleClearSearch = () => {
    setQuery("");
    setHighlightedIdx(-1);
    const next = new URLSearchParams(searchParams);
    next.delete("q");
    setSearchParams(next, { replace: true });
  };

  const handleResumeLookup = (e: FormEvent) => {
    e.preventDefault();
    const code = resumeRefInput.trim().toUpperCase();
    if (!code) return;
    navigate(`/services/status/${encodeURIComponent(code)}`);
  };

  const resetAllFilters = () => {
    setQuery("");
    setActiveDivision("ALL");
    setActiveServiceCategory("ALL");
    setRequirementType("ALL");
    setSortBy("RECOMMENDED");
    setSearchParams({}, { replace: true });
  };

  const divisionTabs = useMemo(
    () => [
      { code: "ALL", label: "All Divisions", hubRoute: undefined as string | undefined },
      ...SERVICE_DIVISION_CODES.map((code: ServiceDivisionCode) => ({
        code,
        label: SERVICE_DIVISIONS[code].shortLabel,
        hubRoute: SERVICE_DIVISIONS[code].hubRoute,
      })),
    ],
    []
  );

  const uniqueCategories = useMemo(() => extractUniqueCategories(services), [services]);

  const visibleServices = useMemo(
    () =>
      filterAndSortServices(services, {
        division: activeDivision,
        category: activeServiceCategory,
        requirementType,
        query,
        sortBy,
      }),
    [services, activeDivision, activeServiceCategory, requirementType, query, sortBy]
  );

  const searchSuggestions = useMemo(
    () => filterSimpleServiceList(services, query),
    [services, query]
  );

  const handleSearchKeyDown = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (!searchListOpen && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
      setSearchListOpen(true);
      setHighlightedIdx(0);
      return;
    }
    if (!searchListOpen) return;
    if (e.key === "Escape") {
      setSearchListOpen(false);
      setHighlightedIdx(-1);
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (searchSuggestions.length === 0) return;
      setHighlightedIdx((prev) => (prev + 1) % searchSuggestions.length);
      return;
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      if (searchSuggestions.length === 0) return;
      setHighlightedIdx((prev) =>
        prev <= 0 ? searchSuggestions.length - 1 : prev - 1
      );
      return;
    }
    if (e.key === "Enter" && highlightedIdx >= 0 && searchSuggestions[highlightedIdx]) {
      e.preventDefault();
      handleSelectServiceOption(searchSuggestions[highlightedIdx]);
    }
  };

  const activeDivisionMeta =
    activeDivision !== "ALL" && activeDivision in SERVICE_DIVISIONS
      ? SERVICE_DIVISIONS[activeDivision as ServiceDivisionCode]
      : null;

  const activeFilterCount =
    (activeDivision !== "ALL" ? 1 : 0) +
    (activeServiceCategory !== "ALL" ? 1 : 0) +
    (requirementType !== "ALL" ? 1 : 0) +
    (sortBy !== "RECOMMENDED" ? 1 : 0) +
    (query.trim() ? 1 : 0);

  const hasActiveFilters = activeFilterCount > 0;

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-900">
      <PageMetadata
        title="Service Centre | Perry Matilda"
        description="Filter and book measuring, space layout design, bespoke fabrication, upholstery, repair, and installation services with Google Calendar & Gmail sync."
      />

      {/* Full-bleed Services Centre Hero Media Slideshow (Images & Videos) */}
      <ServicesHeroMediaBanner>
        <div className="flex flex-col justify-between gap-6">
          <div>
            <h1 className="text-3xl sm:text-4xl lg:text-[44px] font-extrabold uppercase tracking-[0.04em] leading-[1.08] m-0 text-white text-balance drop-shadow-[0_2px_12px_rgba(0,0,0,0.45)]">
              SERVICES CENTRE
            </h1>
          </div>

          {/* Search & Reference Lookup */}
          <div className="space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div ref={searchBoxRef} className="md:col-span-2 relative z-30">
                <form
                  onSubmit={handleSearchSubmit}
                  className="flex items-center bg-white rounded-none p-1"
                  role="search"
                  aria-label="Search services"
                >
                  <div className="relative flex-1 flex items-center">
                    <Search className="w-4 h-4 text-neutral-400 ml-3 shrink-0" aria-hidden="true" />
                    <input
                      type="text"
                      role="combobox"
                      aria-autocomplete="list"
                      aria-expanded={searchListOpen}
                      aria-controls="services-search-listbox"
                      value={query}
                      onFocus={() => setSearchListOpen(true)}
                      onClick={() => setSearchListOpen(true)}
                      onChange={(e) => {
                        setQuery(e.target.value);
                        setSearchListOpen(true);
                        setHighlightedIdx(-1);
                      }}
                      onKeyDown={handleSearchKeyDown}
                      placeholder="Search service..."
                      className="w-full px-3 py-2 text-sm text-neutral-950 placeholder-neutral-400 bg-transparent border-0 focus:outline-none"
                    />
                    {query && (
                      <button
                        type="button"
                        aria-label="Clear search"
                        onClick={handleClearSearch}
                        className="p-1.5 text-neutral-400 hover:text-neutral-700 cursor-pointer border-0 bg-transparent"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                    <button
                      type="button"
                      aria-label={searchListOpen ? "Hide service list" : "Show service list"}
                      onClick={() => setSearchListOpen((open) => !open)}
                      className="p-1.5 mr-1 text-neutral-500 hover:text-neutral-950 cursor-pointer border-0 bg-transparent transition-transform"
                    >
                      <ChevronDown
                        className={`w-4 h-4 transition-transform duration-150 ${
                          searchListOpen ? "rotate-180" : ""
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                  </div>
                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-none bg-neutral-950 hover:bg-[#0e4b5d] text-white text-[11px] font-extrabold uppercase tracking-[0.14em] cursor-pointer transition-colors whitespace-nowrap shrink-0 border-0"
                  >
                    SEARCH
                  </button>
                </form>

                {searchListOpen && (
                  <div
                    id="services-search-listbox"
                    role="listbox"
                    aria-label="Select a service"
                    className="absolute left-0 right-0 top-full mt-1 z-50 bg-white border border-neutral-300 shadow-xl max-h-72 overflow-y-auto py-1"
                  >
                    {query.trim() && (
                      <button
                        type="button"
                        role="option"
                        aria-selected={false}
                        onClick={() => {
                          handleClearSearch();
                          setSearchListOpen(false);
                        }}
                        className="w-full px-3.5 py-2 text-left text-xs font-medium text-neutral-500 hover:bg-neutral-100 hover:text-neutral-950 bg-white border-0 border-b border-neutral-100 cursor-pointer transition-colors"
                      >
                        All Services
                      </button>
                    )}
                    {searchSuggestions.length === 0 ? (
                      <div className="px-3.5 py-2.5 text-xs text-neutral-500">
                        No services found
                      </div>
                    ) : (
                      searchSuggestions.map((service, idx) => {
                        const compactLabel = getCompactServiceLabel(service.title);
                        const isHighlighted = idx === highlightedIdx;
                        const isSelected =
                          query.trim().toLowerCase() === compactLabel.toLowerCase() ||
                          query.trim().toLowerCase() === service.title.toLowerCase();
                        return (
                          <button
                            key={service.slug}
                            type="button"
                            role="option"
                            aria-selected={isSelected}
                            onMouseEnter={() => setHighlightedIdx(idx)}
                            onClick={() => handleSelectServiceOption(service)}
                            className={`w-full px-3.5 py-2 text-left text-xs border-0 flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                              isHighlighted
                                ? "bg-neutral-950 text-white font-semibold"
                                : isSelected
                                  ? "bg-neutral-100 text-neutral-950 font-semibold"
                                  : "bg-white text-neutral-800 font-medium hover:bg-neutral-100"
                            }`}
                          >
                            <span className="truncate">{compactLabel}</span>
                            {isSelected && (
                              <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            )}
                          </button>
                        );
                      })
                    )}
                  </div>
                )}
              </div>

              <form
                onSubmit={handleResumeLookup}
                className="flex items-center bg-neutral-950/65 backdrop-blur-sm border border-white/30 rounded-none p-1"
                aria-label="Find request by reference code"
              >
                <input
                  type="text"
                  value={resumeRefInput}
                  onChange={(e) => setResumeRefInput(e.target.value)}
                  placeholder="Ref (SRQ-...)"
                  className="flex-1 min-w-0 px-3 py-2 text-xs text-white placeholder-white/65 bg-transparent border-0 focus:outline-none"
                />
                <button
                  type="submit"
                  className="px-3.5 py-2.5 rounded-none bg-white text-neutral-950 hover:bg-neutral-200 text-[11px] font-extrabold uppercase tracking-[0.12em] cursor-pointer transition-colors inline-flex items-center gap-1 whitespace-nowrap shrink-0 border-0"
                >
                  <span>TRACK</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </form>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                to="/services/status"
                className="inline-flex items-center gap-2 min-h-[42px] px-5 py-2 rounded-none !bg-neutral-950/60 hover:!bg-white hover:!text-neutral-950 border border-white !text-white text-[11px] font-extrabold uppercase tracking-[0.14em] no-underline transition-colors whitespace-nowrap shrink-0"
              >
                <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                <span>REQUEST STATUS</span>
              </Link>
              <Link
                to={isLoggedIn ? "/services/my-requests" : "/profile-login?redirect=%2Fservices%2Fmy-requests"}
                className="inline-flex items-center gap-2 min-h-[42px] px-5 py-2 rounded-none !bg-white hover:!bg-[#0e4b5d] hover:!text-white !text-neutral-950 text-[11px] font-extrabold uppercase tracking-[0.14em] no-underline transition-colors whitespace-nowrap shrink-0"
              >
                <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{isLoggedIn ? "MY REQUESTS" : "SIGN IN"}</span>
              </Link>
            </div>
          </div>
        </div>
      </ServicesHeroMediaBanner>

      <div className="w-full max-w-[1720px] mx-auto px-4 sm:px-6 md:px-8 lg:px-10 xl:px-12 py-6 sm:py-8 space-y-6">
        {/* Saved Drafts on This Device */}
        {savedDrafts.length > 0 && (
          <section
            aria-label="Saved requests on this device"
            className="bg-white rounded-none border border-neutral-200 p-5 space-y-3"
          >
            <div className="flex items-center gap-2">
              <Bookmark className="w-4 h-4 text-neutral-900" aria-hidden="true" />
              <h2 className="text-sm font-extrabold uppercase tracking-[0.08em] text-neutral-950 m-0">
                SAVED DRAFTS
              </h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {savedDrafts.slice(0, 6).map((draft) => (
                <Link
                  key={draft.referenceCode}
                  to={
                    draft.status === "DRAFT"
                      ? `/services/requests/${encodeURIComponent(draft.referenceCode)}/edit`
                      : `/services/status/${encodeURIComponent(draft.referenceCode)}`
                  }
                  className="flex items-center justify-between gap-3 p-3 rounded-none border border-neutral-200 hover:border-neutral-950 hover:bg-neutral-50 no-underline transition-colors"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-mono font-bold text-neutral-950">
                      {draft.referenceCode}
                    </div>
                    <div className="text-xs font-semibold text-neutral-700 truncate mt-0.5">
                      {draft.serviceTitle}
                    </div>
                  </div>
                  <RequestStatusBadge status={draft.status} />
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* Right-Aligned Filter Trigger Bar */}
        <div className="flex flex-wrap items-center justify-end gap-2.5">
          {hasActiveFilters && (
            <>
              <span className="text-xs text-neutral-600 tabular-nums mr-auto">
                Showing <strong className="text-neutral-950">{visibleServices.length}</strong> of{" "}
                <strong className="text-neutral-950">{services.length}</strong> services
              </span>
              <button
                type="button"
                onClick={resetAllFilters}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-none border border-neutral-300 bg-white hover:border-neutral-950 text-[11px] font-extrabold uppercase tracking-[0.12em] text-neutral-800 cursor-pointer transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Reset</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => setFilterDrawerOpen(true)}
            aria-expanded={filterDrawerOpen}
            aria-controls="services-filter-drawer"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-none bg-neutral-950 hover:bg-[#0e4b5d] text-white border border-neutral-950 hover:border-[#0e4b5d] text-[11px] font-extrabold uppercase tracking-[0.14em] cursor-pointer transition-colors whitespace-nowrap"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              Set Up Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ""}
            </span>
          </button>
        </div>

        {/* Service Cards Grid */}
        {errorMsg && (
          <div
            role="alert"
            className="p-4 rounded-none bg-rose-50 border border-rose-200 text-rose-800 text-sm"
          >
            {errorMsg}
          </div>
        )}

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="h-[238px] rounded-none bg-white border border-neutral-200 animate-pulse p-6"
              />
            ))}
          </div>
        ) : visibleServices.length === 0 ? (
          <div className="bg-white rounded-none border border-neutral-200 p-10 text-center space-y-4">
            <h2 className="text-base font-extrabold uppercase tracking-[0.06em] text-neutral-950 m-0">
              NO MATCHING SERVICES
            </h2>
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
              {activeDivisionMeta?.hubRoute && (
                <Link
                  to={activeDivisionMeta.hubRoute}
                  className="px-5 py-2.5 rounded-none bg-neutral-950 hover:bg-[#0e4b5d] text-white text-[11px] font-extrabold uppercase tracking-[0.14em] no-underline transition-colors"
                >
                  {activeDivisionMeta.hubLabel}
                </Link>
              )}
              <button
                type="button"
                onClick={resetAllFilters}
                className="px-5 py-2.5 rounded-none border border-neutral-900 bg-white hover:bg-neutral-950 hover:text-white text-neutral-950 text-[11px] font-extrabold uppercase tracking-[0.14em] cursor-pointer transition-colors"
              >
                SHOW ALL SERVICES
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {visibleServices.map((service) => (
              <ServiceCard
                key={service.slug}
                service={service}
                onQuickFilterCategory={(cat) => setActiveServiceCategory(cat)}
              />
            ))}
          </div>
        )}
      </div>

      {/* Right-Side Slide-Over Filter Drawer */}
      {filterDrawerOpen && (
        <div
          id="services-filter-drawer"
          role="dialog"
          aria-modal="true"
          aria-label="Set Up Filters"
          className="fixed inset-0 z-[1100] flex justify-end"
        >
          {/* Backdrop */}
          <div
            aria-hidden="true"
            onClick={() => setFilterDrawerOpen(false)}
            className="fixed inset-0 bg-neutral-950/55 backdrop-blur-[1px]"
          />

          {/* Drawer Panel */}
          <div className="relative z-10 w-full max-w-[430px] h-full bg-white border-l border-neutral-200 flex flex-col justify-between shadow-2xl">
            {/* Drawer Header */}
            <div className="px-6 py-5 border-b border-neutral-200 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-extrabold uppercase tracking-[0.06em] text-neutral-950 m-0">
                  SET UP FILTERS
                </h2>
                <p className="text-xs text-neutral-500 m-0 mt-0.5 tabular-nums">
                  Showing <strong className="text-neutral-950">{visibleServices.length}</strong> of{" "}
                  <strong className="text-neutral-950">{services.length}</strong> services
                </p>
              </div>
              <button
                type="button"
                onClick={() => setFilterDrawerOpen(false)}
                aria-label="Close filters"
                className="w-9 h-9 rounded-none border border-neutral-300 bg-white hover:bg-neutral-950 hover:text-white hover:border-neutral-950 text-neutral-900 inline-flex items-center justify-center cursor-pointer transition-colors"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {/* Drawer Body */}
            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
              {/* Service Division */}
              <div className="space-y-2.5">
                <div className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-neutral-600">
                  Division
                </div>
                <div
                  className="flex flex-wrap gap-1.5"
                  role="group"
                  aria-label="Filter by division"
                >
                  {divisionTabs.map((tab) => {
                    const active = activeDivision === tab.code;
                    return (
                      <button
                        key={tab.code}
                        type="button"
                        aria-pressed={active}
                        onClick={() => handleDivisionChange(tab.code)}
                        className={`px-3 py-2 rounded-none text-[11px] font-extrabold uppercase tracking-[0.1em] border transition-colors cursor-pointer ${
                          active
                            ? "bg-neutral-950 text-white border-neutral-950"
                            : "bg-white text-neutral-700 border-neutral-300 hover:border-neutral-950 hover:text-neutral-950"
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Service Type */}
              <div className="space-y-2.5 pt-4 border-t border-neutral-100">
                <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.12em] text-neutral-600">
                  <Filter className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Service Type</span>
                </div>
                <div
                  className="flex flex-wrap gap-1.5"
                  role="group"
                  aria-label="Filter by requirement type"
                >
                  {SERVICE_REQUIREMENT_FILTERS.map((item) => {
                    const active = requirementType === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setRequirementType(item.id)}
                        className={`px-3 py-2 rounded-none text-[11px] font-extrabold uppercase tracking-[0.1em] transition-colors cursor-pointer border ${
                          active
                            ? "bg-neutral-950 text-white border-neutral-950"
                            : "bg-white text-neutral-700 border-neutral-300 hover:border-neutral-950"
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Category Select */}
              {uniqueCategories.length > 0 && (
                <div className="space-y-2 pt-4 border-t border-neutral-100">
                  <label
                    htmlFor="service-category-select"
                    className="block text-[11px] font-extrabold uppercase tracking-[0.12em] text-neutral-600"
                  >
                    Category
                  </label>
                  <select
                    id="service-category-select"
                    value={activeServiceCategory}
                    onChange={(e) => setActiveServiceCategory(e.target.value)}
                    className="w-full rounded-none border border-neutral-300 bg-white px-3 py-2.5 text-xs font-bold text-neutral-950 focus:outline-none focus:border-neutral-950"
                  >
                    <option value="ALL">All Categories ({services.length})</option>
                    {uniqueCategories.map((cat) => (
                      <option key={cat.code} value={cat.code}>
                        {cat.label} ({cat.count})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Sort By */}
              <div className="space-y-2 pt-4 border-t border-neutral-100">
                <label
                  htmlFor="service-sort-select"
                  className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.12em] text-neutral-600"
                >
                  <ArrowUpDown className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Sort By</span>
                </label>
                <select
                  id="service-sort-select"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as ServiceSortMode)}
                  className="w-full rounded-none border border-neutral-300 bg-white px-3 py-2.5 text-xs font-bold text-neutral-950 focus:outline-none focus:border-neutral-950"
                >
                  <option value="RECOMMENDED">Recommended</option>
                  <option value="SHORTEST">Shortest Duration</option>
                  <option value="TITLE_ASC">Alphabetical (A–Z)</option>
                </select>
              </div>
            </div>

            {/* Drawer Footer */}
            <div className="px-6 py-4 border-t border-neutral-200 bg-neutral-50 flex items-center gap-2.5">
              <button
                type="button"
                onClick={resetAllFilters}
                disabled={!hasActiveFilters}
                className="px-4 py-2.5 rounded-none border border-neutral-300 bg-white hover:border-neutral-950 text-[11px] font-extrabold uppercase tracking-[0.12em] text-neutral-800 cursor-pointer disabled:opacity-40 transition-colors"
              >
                Reset
              </button>
              <button
                type="button"
                onClick={() => setFilterDrawerOpen(false)}
                className="flex-1 px-5 py-2.5 rounded-none bg-neutral-950 hover:bg-[#0e4b5d] text-white text-[11px] font-extrabold uppercase tracking-[0.14em] cursor-pointer border-0 transition-colors"
              >
                Show {visibleServices.length} Services
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
