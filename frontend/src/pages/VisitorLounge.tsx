import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  Box,
  Calendar,
  Clock,
  Factory,
  FileSpreadsheet,
  GitCompare,
  Layers,
  Lock,
  LogIn,
  LogOut,
  Package,
  Palette,
  ShieldCheck,
  ShoppingBag,
  Star,
  UserCheck,
  UserPlus,
  type LucideIcon,
} from "lucide-react";
import PageMetadata from "../components/PageMetadata";
import { ServiceCardEffectLayer } from "../components/services/ServiceCardVisual";
import { useAuth } from "../Context/AuthContext";
import {
  CLIENT_PORTAL_FEATURES,
  SUPPLIER_PORTAL_FEATURES,
  buildPortalAuthUrl,
  isSupplierRole,
  parsePortalKindFromSearch,
  type AccountPortalKind,
  type VisitorPortalFeature,
} from "../../../shared/visitorAccessHelpers";
import { formatRoleLabel, isOperatorRole } from "../../../shared/roleHelpers";

const FEATURE_ICON_MAP: Record<VisitorPortalFeature["iconName"], LucideIcon> = {
  Box,
  Calendar,
  Palette,
  Star,
  Layers,
  ShoppingBag,
  FileSpreadsheet,
  Lock,
  ShieldCheck,
  Clock,
  GitCompare,
  Package,
};

type FeatureViewMode = "both" | "client" | "supplier";

export default function VisitorLounge() {
  const location = useLocation();
  const navigate = useNavigate();
  const { isLoggedIn, user, logout } = useAuth();

  const preferredFromQuery = parsePortalKindFromSearch(location.search);
  const [focusedPortal, setFocusedPortal] = useState<AccountPortalKind | null>(preferredFromQuery);
  const [featureView, setFeatureView] = useState<FeatureViewMode>("both");

  useEffect(() => {
    setFocusedPortal(parsePortalKindFromSearch(location.search));
  }, [location.search]);

  const userIsOperator = Boolean(isLoggedIn && user && isOperatorRole(user.role));
  const userIsSupplier = Boolean(isLoggedIn && user && isSupplierRole(user.role));

  const handleOpenAuth = (portal: AccountPortalKind, mode: "login" | "signup") => {
    navigate(buildPortalAuthUrl(portal, mode));
  };

  const handleFocusFeatures = (portal: AccountPortalKind) => {
    setFocusedPortal(portal);
    setFeatureView(portal);
    const el = document.getElementById("visitor-lounge-features");
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const renderFeatureRow = (item: VisitorPortalFeature, accent: "teal" | "slate") => {
    const Icon = FEATURE_ICON_MAP[item.iconName];
    return (
      <li
        key={item.id}
        className="flex items-start gap-4 py-4 first:pt-1 last:pb-1 border-b border-slate-100 last:border-b-0"
      >
        <div
          className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
            accent === "teal"
              ? "bg-[#0c3c4b]/8 text-[#0c3c4b]"
              : "bg-slate-900/6 text-slate-800"
          }`}
          aria-hidden="true"
        >
          <Icon className="h-5 w-5" strokeWidth={1.85} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
            <h4 className="m-0 text-[15px] font-bold text-slate-900 leading-snug">
              {item.title}
            </h4>
            <span className="text-[11px] font-semibold text-slate-500 whitespace-nowrap">
              {item.highlight}
            </span>
          </div>
          <p className="m-0 mt-1 text-[13.5px] leading-relaxed text-slate-600">
            {item.summary}
          </p>
        </div>
      </li>
    );
  };

  return (
    <div className="flex-1 w-full bg-[#f8fafc] text-slate-900">
      <PageMetadata
        title="Visitor Lounge — Be a Client or Be a Supplier"
        description="Explore registered Client and Supplier benefits at Perry Matilda. Sign in or create your dedicated Client or Supplier account."
        canonicalPath="/visitor-lounge"
      />

      {/* Main Content Container */}
      <div className="w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-10 py-10 sm:py-12 space-y-10">
        {/* Editorial Header */}
        <header className="pb-5 border-b border-neutral-200">
          <h1 className="m-0 text-2xl sm:text-3xl lg:text-[34px] font-extrabold uppercase tracking-[0.04em] leading-tight text-neutral-950">
            VISITOR LOUNGE
          </h1>
        </header>

        {/* Signed-in account context banner */}
        {isLoggedIn && user && (
          <div
            role="status"
            className="rounded-none bg-white border border-neutral-200 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div className="font-bold text-sm text-neutral-950">
              {user.name} · {formatRoleLabel(user.role)}
            </div>
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <Link
                to={userIsOperator ? "/admin-home" : userIsSupplier ? "/suppliers" : "/customers"}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-5 py-2 rounded-none bg-neutral-950 hover:bg-[#0e4b5d] !text-white text-[11px] font-extrabold uppercase tracking-[0.14em] no-underline whitespace-nowrap transition-colors"
              >
                <span>
                  {userIsOperator
                    ? "ADMIN WORKSPACE"
                    : userIsSupplier
                    ? "SUPPLIER PORTAL"
                    : "CLIENT PORTAL"}
                </span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
              <button
                type="button"
                onClick={() => logout()}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-5 py-2 rounded-none bg-white hover:bg-neutral-950 hover:text-white border border-neutral-900 text-neutral-950 text-[11px] font-extrabold uppercase tracking-[0.14em] whitespace-nowrap cursor-pointer transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span>SIGN OUT</span>
              </button>
            </div>
          </div>
        )}

        {/* Two Primary Selection Cards: "BE A CLIENT" & "BE A SUPPLIER" */}
        <section
          aria-label="Account selection cards"
          className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch"
        >
          {/* CARD 1: BE A CLIENT */}
          <article
            data-testid="visitor-card-client"
            className={`group relative flex flex-col justify-between overflow-hidden rounded-none p-7 sm:p-9 text-white transition-transform duration-300 ${
              focusedPortal === "client"
                ? "ring-2 ring-offset-2 ring-neutral-950"
                : ""
            }`}
            style={{
              background: "linear-gradient(135deg, #0e4b5d 0%, #082a35 100%)",
              border: "1px solid rgba(255,255,255,0.14)",
            }}
          >
            <ServiceCardEffectLayer effect="3d-spin" isDarkBackground={true} />

            <div className="relative z-10 flex flex-col h-full justify-between gap-8">
              <div className="flex items-start justify-between gap-5">
                <div className="space-y-2 max-w-md">
                  <h2 className="m-0 text-2xl sm:text-3xl font-extrabold uppercase tracking-[0.04em] leading-tight text-white">
                    BE A CLIENT
                  </h2>
                </div>

                {/* Glossy 3D Pedestal Icon */}
                <div
                  className="relative hidden sm:flex h-24 w-24 shrink-0 items-center justify-center select-none"
                  aria-hidden="true"
                >
                  <div
                    className="svc-orbit-ring absolute h-24 w-24 rounded-full border"
                    style={{ borderColor: "rgba(255,255,255,0.34)" }}
                  />
                  <div
                    className="relative flex h-20 w-20 items-center justify-center rounded-none backdrop-blur-md transition-transform duration-300 group-hover:scale-105"
                    style={{
                      background:
                        "linear-gradient(145deg, rgba(255,255,255,0.26) 0%, rgba(255,255,255,0.08) 100%)",
                      border: "1px solid rgba(255,255,255,0.38)",
                    }}
                  >
                    <UserCheck className="h-9 w-9 text-white" strokeWidth={1.7} />
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-white/15 space-y-5">
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    data-testid="visitor-client-signup-btn"
                    onClick={() => handleOpenAuth("client", "signup")}
                    className="no-btn-fx inline-flex items-center justify-center gap-2 min-h-[44px] px-6 py-2.5 rounded-none bg-white hover:bg-neutral-950 text-neutral-950 hover:text-white border border-white hover:border-neutral-950 text-[11px] font-extrabold uppercase tracking-[0.14em] whitespace-nowrap cursor-pointer transition-colors"
                  >
                    <UserPlus className="w-4 h-4" aria-hidden="true" />
                    <span>CLIENT SIGN UP</span>
                  </button>

                  <button
                    type="button"
                    data-testid="visitor-client-login-btn"
                    onClick={() => handleOpenAuth("client", "login")}
                    className="no-btn-fx inline-flex items-center justify-center gap-2 min-h-[44px] px-6 py-2.5 rounded-none bg-transparent hover:bg-white text-white hover:text-neutral-950 border border-white text-[11px] font-extrabold uppercase tracking-[0.14em] whitespace-nowrap cursor-pointer transition-colors"
                  >
                    <LogIn className="w-4 h-4" aria-hidden="true" />
                    <span>CLIENT LOGIN</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleFocusFeatures("client")}
                    className="no-btn-fx ml-auto inline-flex items-center gap-1 min-h-[40px] px-2 text-[11px] font-extrabold uppercase tracking-[0.12em] text-white/80 hover:text-white bg-transparent border-0 cursor-pointer whitespace-nowrap"
                  >
                    <span>FEATURES</span>
                    <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          </article>

          {/* CARD 2: BE A SUPPLIER */}
          <article
            data-testid="visitor-card-supplier"
            className={`group relative flex flex-col justify-between overflow-hidden rounded-none p-7 sm:p-9 bg-white text-neutral-950 border border-neutral-200 hover:border-neutral-950 transition-colors ${
              focusedPortal === "supplier"
                ? "ring-2 ring-offset-2 ring-neutral-950"
                : ""
            }`}
          >
            <ServiceCardEffectLayer effect="pulse-ring" isDarkBackground={false} />

            <div className="relative z-10 flex flex-col h-full justify-between gap-8">
              <div className="flex items-start justify-between gap-5">
                <div className="space-y-2 max-w-md">
                  <h2 className="m-0 text-2xl sm:text-3xl font-extrabold uppercase tracking-[0.04em] leading-tight text-neutral-950">
                    BE A SUPPLIER
                  </h2>
                </div>

                {/* Obsidian 3D Pedestal Icon */}
                <div
                  className="relative hidden sm:flex h-24 w-24 shrink-0 items-center justify-center select-none"
                  aria-hidden="true"
                >
                  <div className="relative flex h-20 w-20 items-center justify-center rounded-none bg-neutral-950">
                    <Factory className="h-9 w-9 text-white" strokeWidth={1.7} />
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-neutral-200 space-y-5">
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    data-testid="visitor-supplier-signup-btn"
                    onClick={() => handleOpenAuth("supplier", "signup")}
                    className="no-btn-fx inline-flex items-center justify-center gap-2 min-h-[44px] px-6 py-2.5 rounded-none bg-neutral-950 hover:bg-[#0e4b5d] text-white border-0 text-[11px] font-extrabold uppercase tracking-[0.14em] whitespace-nowrap cursor-pointer transition-colors"
                  >
                    <UserPlus className="w-4 h-4" aria-hidden="true" />
                    <span>SUPPLIER SIGN UP</span>
                  </button>

                  <button
                    type="button"
                    data-testid="visitor-supplier-login-btn"
                    onClick={() => handleOpenAuth("supplier", "login")}
                    className="no-btn-fx inline-flex items-center justify-center gap-2 min-h-[44px] px-6 py-2.5 rounded-none bg-white hover:bg-neutral-950 text-neutral-950 hover:text-white border border-neutral-900 text-[11px] font-extrabold uppercase tracking-[0.14em] whitespace-nowrap cursor-pointer transition-colors"
                  >
                    <LogIn className="w-4 h-4" aria-hidden="true" />
                    <span>SUPPLIER LOGIN</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleFocusFeatures("supplier")}
                    className="no-btn-fx ml-auto inline-flex items-center gap-1 min-h-[40px] px-2 text-[11px] font-extrabold uppercase tracking-[0.12em] text-neutral-800 hover:text-neutral-950 bg-transparent border-0 cursor-pointer whitespace-nowrap"
                  >
                    <span>FEATURES</span>
                    <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          </article>
        </section>

        {/* Registered Client & Supplier Features Showcase */}
        <section
          id="visitor-lounge-features"
          aria-labelledby="visitor-features-heading"
          className="space-y-6 pt-2"
        >
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-neutral-200 pb-5">
            <h2
              id="visitor-features-heading"
              className="m-0 text-2xl sm:text-3xl font-extrabold uppercase tracking-[0.04em] text-neutral-950"
            >
              MEMBER BENEFITS
            </h2>

            {/* Interactive Segmented Filter */}
            <div
              role="tablist"
              aria-label="Filter account features"
              className="inline-flex items-center border border-neutral-300 bg-white self-start md:self-auto"
            >
              {(
                [
                  ["both", "BOTH"],
                  ["client", "CLIENT"],
                  ["supplier", "SUPPLIER"],
                ] as const
              ).map(([key, label], idx) => {
                const active = featureView === key;
                return (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      setFeatureView(key);
                      if (key === "client" || key === "supplier") {
                        setFocusedPortal(key);
                      } else {
                        setFocusedPortal(null);
                      }
                    }}
                    className={`no-btn-fx min-h-[38px] px-4 py-1.5 rounded-none text-[11px] font-extrabold uppercase tracking-[0.12em] whitespace-nowrap cursor-pointer border-0 ${
                      idx > 0 ? "border-l border-neutral-300" : ""
                    } ${
                      active
                        ? "bg-neutral-950 text-white"
                        : "bg-white text-neutral-700 hover:bg-neutral-100"
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Feature Columns */}
          <div
            className={`grid grid-cols-1 gap-8 ${
              featureView === "both" ? "lg:grid-cols-2" : "lg:grid-cols-1"
            }`}
          >
            {/* Registered Client Features */}
            {(featureView === "both" || featureView === "client") && (
              <div
                data-testid="visitor-client-features"
                className="bg-white rounded-none border border-neutral-200 p-6 sm:p-8 flex flex-col justify-between gap-6"
              >
                <div className="space-y-4">
                  <div className="pb-3 border-b border-neutral-100">
                    <h3 className="m-0 text-base font-extrabold uppercase tracking-[0.06em] text-neutral-950">
                      CLIENT FEATURES
                    </h3>
                  </div>

                  <ul
                    className={`m-0 p-0 list-none ${
                      featureView === "client"
                        ? "grid grid-cols-1 md:grid-cols-2 gap-x-8"
                        : ""
                    }`}
                  >
                    {CLIENT_PORTAL_FEATURES.map((feat) => renderFeatureRow(feat, "teal"))}
                  </ul>
                </div>

                <div className="pt-4 border-t border-neutral-100 flex flex-wrap items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => handleOpenAuth("client", "login")}
                    className="no-btn-fx min-h-[40px] px-5 py-2 rounded-none border border-neutral-900 bg-white hover:bg-neutral-950 hover:text-white text-[11px] font-extrabold uppercase tracking-[0.14em] text-neutral-950 whitespace-nowrap cursor-pointer transition-colors"
                  >
                    CLIENT LOGIN
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOpenAuth("client", "signup")}
                    className="no-btn-fx min-h-[40px] px-5 py-2 rounded-none bg-neutral-950 hover:bg-[#0e4b5d] border-0 text-[11px] font-extrabold uppercase tracking-[0.14em] text-white whitespace-nowrap cursor-pointer transition-colors"
                  >
                    REGISTER CLIENT
                  </button>
                </div>
              </div>
            )}

            {/* Registered Supplier Features */}
            {(featureView === "both" || featureView === "supplier") && (
              <div
                data-testid="visitor-supplier-features"
                className="bg-white rounded-none border border-neutral-200 p-6 sm:p-8 flex flex-col justify-between gap-6"
              >
                <div className="space-y-4">
                  <div className="pb-3 border-b border-neutral-100">
                    <h3 className="m-0 text-base font-extrabold uppercase tracking-[0.06em] text-neutral-950">
                      SUPPLIER FEATURES
                    </h3>
                  </div>

                  <ul
                    className={`m-0 p-0 list-none ${
                      featureView === "supplier"
                        ? "grid grid-cols-1 md:grid-cols-2 gap-x-8"
                        : ""
                    }`}
                  >
                    {SUPPLIER_PORTAL_FEATURES.map((feat) => renderFeatureRow(feat, "slate"))}
                  </ul>
                </div>

                <div className="pt-4 border-t border-neutral-100 flex flex-wrap items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => handleOpenAuth("supplier", "login")}
                    className="no-btn-fx min-h-[40px] px-5 py-2 rounded-none border border-neutral-900 bg-white hover:bg-neutral-950 hover:text-white text-[11px] font-extrabold uppercase tracking-[0.14em] text-neutral-950 whitespace-nowrap cursor-pointer transition-colors"
                  >
                    SUPPLIER LOGIN
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOpenAuth("supplier", "signup")}
                    className="no-btn-fx min-h-[40px] px-5 py-2 rounded-none bg-neutral-950 hover:bg-[#0e4b5d] border-0 text-[11px] font-extrabold uppercase tracking-[0.14em] text-white whitespace-nowrap cursor-pointer transition-colors"
                  >
                    REGISTER SUPPLIER
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
