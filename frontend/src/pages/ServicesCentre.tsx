import { useEffect, useState, useMemo, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowRight, Bookmark, FileText, Search, ShieldCheck, X } from "lucide-react";
import PageMetadata from "../components/PageMetadata";
import ServiceCard from "../components/services/ServiceCard";
import { RequestStatusBadge } from "../components/services/ServiceStatusBadge";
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

export default function ServicesCentre() {
  const { isLoggedIn } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialCategory = (searchParams.get("category") || "ALL").toUpperCase();
  const initialQuery = searchParams.get("q") || "";

  const [services, setServices] = useState<ServiceDefinitionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [query, setQuery] = useState(initialQuery);
  const [activeCategory, setActiveCategory] = useState<string>(initialCategory);
  const [resumeRefInput, setResumeRefInput] = useState("");
  const [savedDrafts] = useState<SavedServiceDraftRef[]>(() => readSavedServiceDrafts());

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setErrorMsg("");
    fetchServiceCatalog({ q: query })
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
  }, [query, activeCategory]);

  const handleCategoryChange = (cat: string) => {
    setActiveCategory(cat);
    const next = new URLSearchParams(searchParams);
    if (cat === "ALL") next.delete("category");
    else next.set("category", cat);
    setSearchParams(next, { replace: true });
  };

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    const next = new URLSearchParams(searchParams);
    if (query.trim()) next.set("q", query.trim());
    else next.delete("q");
    setSearchParams(next, { replace: true });
  };

  const handleResumeLookup = (e: FormEvent) => {
    e.preventDefault();
    const code = resumeRefInput.trim().toUpperCase();
    if (!code) return;
    navigate(`/services/status/${encodeURIComponent(code)}`);
  };

  const divisionTabs = useMemo(
    () => [
      { code: "ALL", label: "All", hubRoute: undefined as string | undefined },
      ...SERVICE_DIVISION_CODES.map((code: ServiceDivisionCode) => ({
        code,
        label: SERVICE_DIVISIONS[code].shortLabel,
        hubRoute: SERVICE_DIVISIONS[code].hubRoute,
      })),
    ],
    []
  );

  const visibleServices = useMemo(() => {
    if (activeCategory === "ALL") return services;
    return services.filter((svc) => (svc.divisionCode || "").toUpperCase() === activeCategory);
  }, [services, activeCategory]);

  const activeDivisionMeta =
    activeCategory !== "ALL" && activeCategory in SERVICE_DIVISIONS
      ? SERVICE_DIVISIONS[activeCategory as ServiceDivisionCode]
      : null;

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-900">
      <PageMetadata
        title="Service Centre | Perry Matilda"
        description="Book measuring, room layout advice, re-upholstery, assembly, repairs, and care services with clear progress tracking."
      />

      {/* Hero Banner matching storefront colors */}
      <section className="bg-[#0c3c4b] text-white border-b border-[#092e3a]">
        <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-10 sm:py-14">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8">
            <div className="max-w-2xl space-y-2">
              <p className="text-xs font-bold uppercase tracking-widest text-cyan-200 m-0">
                Service Centre
              </p>
              <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight leading-tight m-0 text-white">
                How can we help?
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <Link
                to="/services/status"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white text-xs sm:text-sm font-semibold no-underline transition-colors"
              >
                <FileText className="w-4 h-4 text-cyan-200" aria-hidden="true" />
                <span>Check request status</span>
              </Link>
              <Link
                to={isLoggedIn ? "/services/my-requests" : "/profile-login?redirect=%2Fservices%2Fmy-requests"}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#00A88F] hover:bg-[#008f7a] text-white text-xs sm:text-sm font-bold no-underline transition-colors"
              >
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                <span>{isLoggedIn ? "My requests" : "Sign in for history"}</span>
              </Link>
            </div>
          </div>

          {/* Search & Resume Bar */}
          <div className="mt-8 grid grid-cols-1 lg:grid-cols-3 gap-4">
            <form
              onSubmit={handleSearchSubmit}
              className="lg:col-span-2 flex items-center bg-white rounded-2xl p-1.5 shadow-sm"
              role="search"
              aria-label="Search services"
            >
              <div className="relative flex-1 flex items-center">
                <Search className="w-4 h-4 text-slate-400 ml-3 shrink-0" aria-hidden="true" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search services (e.g. measuring, sofa, repair, cleaning)..."
                  className="w-full px-3 py-2 text-sm text-slate-900 placeholder-slate-400 bg-transparent border-0 focus:outline-none"
                />
                {query && (
                  <button
                    type="button"
                    aria-label="Clear search"
                    onClick={() => setQuery("")}
                    className="p-1.5 text-slate-400 hover:text-slate-600 cursor-pointer border-0 bg-transparent"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-[#0e4b5d] hover:bg-[#09323e] text-white text-xs sm:text-sm font-bold cursor-pointer transition-colors shrink-0"
              >
                Search
              </button>
            </form>

            <form
              onSubmit={handleResumeLookup}
              className="flex items-center bg-white/10 border border-white/20 rounded-2xl p-1.5"
              aria-label="Find request by reference code"
            >
              <input
                type="text"
                value={resumeRefInput}
                onChange={(e) => setResumeRefInput(e.target.value)}
                placeholder="Reference (e.g. SRQ-...)"
                className="flex-1 min-w-0 px-3 py-2 text-sm text-white placeholder-cyan-100/70 bg-transparent border-0 focus:outline-none"
              />
              <button
                type="submit"
                className="px-3.5 py-2 rounded-xl bg-white text-[#0c3c4b] hover:bg-cyan-50 text-xs font-bold cursor-pointer transition-colors inline-flex items-center gap-1 shrink-0"
              >
                <span>Open</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </form>
          </div>
        </div>
      </section>

      <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-8 sm:py-10 space-y-8">
        {/* Connected Hubs */}
        <section aria-label="Service hubs" className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            { to: "/advice", title: "Advice & Samples" },
            { to: "/sourcing", title: "Trade & RFQ" },
            { to: "/support", title: "Claims & Support" },
            { to: "/my-projects", title: "My Projects" },
          ].map((hub) => (
            <Link
              key={hub.to}
              to={hub.to}
              className="bg-white rounded-2xl border border-slate-200 hover:border-[#0e4b5d]/60 px-4 py-3.5 flex items-center justify-between gap-2 no-underline transition-colors"
            >
              <span className="text-sm font-bold text-slate-900">{hub.title}</span>
              <ArrowRight className="w-4 h-4 text-[#0e4b5d] shrink-0" aria-hidden="true" />
            </Link>
          ))}
        </section>

        {/* Saved Drafts on This Device */}
        {savedDrafts.length > 0 && (
          <section
            aria-label="Saved requests on this device"
            className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Bookmark className="w-4 h-4 text-[#0e4b5d]" aria-hidden="true" />
                <h2 className="text-sm font-bold text-slate-900 m-0">
                  Saved on this device
                </h2>
              </div>
              <span className="text-xs text-slate-500">Pick up where you left off</span>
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
                  className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200 hover:border-[#0e4b5d]/50 hover:bg-slate-50 no-underline transition-colors"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-mono font-bold text-[#0e4b5d]">
                      {draft.referenceCode}
                    </div>
                    <div className="text-xs font-semibold text-slate-800 truncate mt-0.5">
                      {draft.serviceTitle}
                    </div>
                  </div>
                  <RequestStatusBadge status={draft.status} />
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* 7-Division Filters */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div
            className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1"
            role="group"
            aria-label="Filter services by division"
          >
            {divisionTabs.map((tab) => {
              const active = activeCategory === tab.code;
              return (
                <button
                  key={tab.code}
                  type="button"
                  aria-pressed={active}
                  onClick={() => handleCategoryChange(tab.code)}
                  className={`shrink-0 whitespace-nowrap px-4 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0e4b5d] ${
                    active
                      ? "bg-[#0e4b5d] text-white border-[#0e4b5d]"
                      : "bg-white text-slate-700 border-slate-200 hover:border-[#0e4b5d]/40 hover:bg-slate-50"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
          {activeDivisionMeta?.hubRoute && (
            <Link
              to={activeDivisionMeta.hubRoute}
              className="shrink-0 inline-flex items-center gap-1.5 text-xs font-bold text-[#0e4b5d] hover:underline no-underline"
            >
              <span>{activeDivisionMeta.hubLabel || activeDivisionMeta.label}</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          )}
        </div>

        {/* Service Cards Grid */}
        {errorMsg && (
          <div
            role="alert"
            className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-sm"
          >
            {errorMsg}
          </div>
        )}

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="h-[218px] rounded-[22px] bg-white border border-slate-200 animate-pulse p-6"
              />
            ))}
          </div>
        ) : visibleServices.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-3">
            <h2 className="text-base font-bold text-slate-900 m-0">
              {activeDivisionMeta?.hubLabel || "No matching services"}
            </h2>
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              {activeDivisionMeta?.hubRoute && (
                <Link
                  to={activeDivisionMeta.hubRoute}
                  className="px-4 py-2 rounded-xl bg-[#0e4b5d] text-white text-xs font-bold no-underline"
                >
                  {activeDivisionMeta.hubLabel}
                </Link>
              )}
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  handleCategoryChange("ALL");
                }}
                className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-bold cursor-pointer"
              >
                Show all
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {visibleServices.map((service) => (
              <ServiceCard key={service.slug} service={service} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
