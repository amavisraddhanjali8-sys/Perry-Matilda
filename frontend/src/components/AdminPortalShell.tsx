import React, { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { App as AntdApp, ConfigProvider, Drawer, Modal } from "antd";
import {
  FiArchive,
  FiBookOpen,
  FiBriefcase,
  FiCheckCircle,
  FiChevronDown,
  FiCpu,
  FiExternalLink,
  FiFolder,
  FiGrid,
  FiImage,
  FiKey,
  FiLayers,
  FiLock,
  FiLogOut,
  FiMail,
  FiMenu,
  FiMessageCircle,
  FiMessageSquare,
  FiPlus,
  FiSettings,
  FiShield,
  FiShoppingBag,
  FiSliders,
  FiSun,
  FiUser,
  FiUsers,
} from "react-icons/fi";
import AxiosConfig from "../Context/AxiosConfig";
import { useAuth } from "../Context/AuthContext";
import Notification from "../pages/Adminpages/Notification";
import BrandLogo from "./BrandLogo";
import PasswordReset from "./PasswordReset";
import {
  getActiveAdminNavKey,
  getAdminBreadcrumb,
} from "../utils/adminPortalHelpers";
import {
  getAuthorizedNavItemsForRole,
  getHeaderNavStructureForRole,
  getRolePortalMeta,
} from "../../../shared/rolePortalConfig";
import { detectHorizontalSwipe } from "../utils/touchGestureHelpers";

export interface AdminSummaryStats {
  admins: number;
  designs: number;
  categories?: number;
  customers: number;
  verifiedCustomers: number;
  orders: number;
  pendingOrders: number;
  completedOrders: number;
  projects: number;
  totalProjectBudget: number;
  feedbacks: number;
  unreadNotifications: number;
}

export interface ShellActionButton {
  label: string;
  onClick: () => void;
  icon?: React.ReactNode;
  disabled?: boolean;
  loading?: boolean;
  testId?: string;
}

export interface ShellStatItem {
  label: string;
  value: string | number;
  tone?: "default" | "green" | "red" | "navy" | "amber";
}

interface AdminPortalShellProps {
  children: React.ReactNode;
  sectionTitle?: string;
  stats?: ShellStatItem[];
  actions?: ShellActionButton[];
  primaryAction?: ShellActionButton;
  // Backwards-compatible legacy props mapped into the single-column workspace
  sectionCode?: string;
  sectionSubtitle?: string;
  bannerLeftTitle?: string;
  bannerLeftLines?: Array<{ label: string; value: string }>;
  bannerRightTitle?: string;
  bannerRightLines?: string[];
  contextCardLabel?: string;
  contextTitle?: string;
  contextSubtitle?: string;
  contextMeta?: string;
  contextAvatar?: string;
  railTopAction?: ShellActionButton;
  kpiLabel?: string;
  kpiValue?: string | number;
  kpiNote?: string;
  kpiStatusText?: string;
  kpiStatusTone?: "navy" | "green" | "red";
  kpiFooterLabel?: string;
  kpiFooterValue?: string;
  railSecondaryLeft?: ShellActionButton;
  railSecondaryRight?: ShellActionButton;
  railPrimaryAction?: ShellActionButton;
  headerAction?: ShellActionButton;
  customRightRail?: React.ReactNode;
  refreshTrigger?: number | string;
}

const NAV_ICONS: Record<string, React.ReactNode> = {
  overview: <FiGrid className="text-[13px]" />,
  designs: <FiLayers className="text-[13px]" />,
  "add-design": <FiPlus className="text-[13px]" />,
  categories: <FiFolder className="text-[13px]" />,
  customers: <FiUsers className="text-[13px]" />,
  orders: <FiShoppingBag className="text-[13px]" />,
  projects: <FiBriefcase className="text-[13px]" />,
  feedback: <FiMessageSquare className="text-[13px]" />,
  "about-cms": <FiSliders className="text-[13px]" />,
  ads: <FiImage className="text-[13px]" />,
  portals: <FiExternalLink className="text-[13px]" />,
  blogs: <FiBookOpen className="text-[13px]" />,
  chatbot: <FiMessageCircle className="text-[13px]" />,
  approvals: <FiCheckCircle className="text-[13px]" />,
  governance: <FiSliders className="text-[13px]" />,
  vault: <FiArchive className="text-[13px]" />,
  privacy: <FiLock className="text-[13px]" />,
  inspection: <FiCpu className="text-[13px]" />,
  commerce: <FiShoppingBag className="text-[13px]" />,
  finance: <FiBriefcase className="text-[13px]" />,
  lifecycle: <FiArchive className="text-[13px]" />,
  "crm-comms": <FiMessageSquare className="text-[13px]" />,
  security: <FiShield className="text-[13px]" />,
  "enterprise-ops": <FiCpu className="text-[13px]" />,
  emails: <FiMail className="text-[13px]" />,
  "service-centre": <FiSliders className="text-[13px]" />,
  "advice-sourcing": <FiBriefcase className="text-[13px]" />,
  "care-projects": <FiShield className="text-[13px]" />,
  "operations-hub": <FiGrid className="text-[13px]" />,
  "seasonal-effects": <FiSun className="text-[13px]" />,
  account: <FiUser className="text-[13px]" />,
  settings: <FiSettings className="text-[13px]" />,
};

const DEFAULT_AVATAR = "/assets/about/director.jpg";

export default function AdminPortalShell({
  children,
  sectionTitle,
  stats,
  actions,
  primaryAction,
  bannerLeftLines,
  contextAvatar,
  railTopAction,
  kpiLabel,
  kpiValue,
  railSecondaryLeft,
  railSecondaryRight,
  railPrimaryAction,
  headerAction,
  refreshTrigger,
}: AdminPortalShellProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [openGroupKey, setOpenGroupKey] = useState<string | null>(null);
  const navBarRef = useRef<HTMLDivElement | null>(null);
  const drawerTouchRef = useRef<{ x: number; y: number; time: number } | null>(null);
  const [summary, setSummary] = useState<AdminSummaryStats>({
    admins: 0,
    designs: 0,
    customers: 0,
    verifiedCustomers: 0,
    orders: 0,
    pendingOrders: 0,
    completedOrders: 0,
    projects: 0,
    totalProjectBudget: 0,
    feedbacks: 0,
    unreadNotifications: 0,
  });

  const roleMeta = getRolePortalMeta(user?.role);
  const { directItems, groups } = getHeaderNavStructureForRole(user?.role);
  const authorizedNavItems = getAuthorizedNavItemsForRole(user?.role);

  useEffect(() => {
    setOpenGroupKey(null);
  }, [location.pathname]);

  useEffect(() => {
    if (!openGroupKey) return;
    const handleOutside = (evt: MouseEvent) => {
      if (navBarRef.current && !navBarRef.current.contains(evt.target as Node)) {
        setOpenGroupKey(null);
      }
    };
    const handleEsc = (evt: KeyboardEvent) => {
      if (evt.key === "Escape") setOpenGroupKey(null);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [openGroupKey]);

  useEffect(() => {
    let active = true;
    AxiosConfig.get<AdminSummaryStats>("/admin/summary")
      .then((res) => {
        if (active && res.data) {
          setSummary(res.data);
        }
      })
      .catch(() => {
        // Keep last known summary quietly
      });
    return () => {
      active = false;
    };
  }, [location.pathname, refreshTrigger]);

  const activeNavKey = getActiveAdminNavKey(location.pathname);
  const breadcrumb = getAdminBreadcrumb(location.pathname);

  const adminName = user?.name || roleMeta.badgeLabel;
  const adminPhoto = contextAvatar || user?.logo || DEFAULT_AVATAR;

  const handleLogout = async () => {
    try {
      await AxiosConfig.post("/auth/logout");
    } catch {
      // Ignore network errors on logout cleanup
    } finally {
      logout();
      navigate("/admin-login", { replace: true });
    }
  };

  const resolvedTitle = sectionTitle || breadcrumb.title;

  const resolvedStats: ShellStatItem[] = (() => {
    if (stats && stats.length > 0) return stats;
    if (bannerLeftLines && bannerLeftLines.length > 0) {
      const mapped: ShellStatItem[] = bannerLeftLines.map((line) => ({
        label: line.label,
        value: line.value,
      }));
      if (kpiLabel && kpiValue !== undefined && mapped.length < 4) {
        mapped.push({ label: kpiLabel, value: kpiValue });
      }
      return mapped.slice(0, 4);
    }
    if (roleMeta.role === "product_manager") {
      return [
        { label: "Designs", value: summary.designs },
        { label: "Categories", value: summary.categories ?? 0 },
        { label: "Alerts", value: summary.unreadNotifications },
      ];
    }
    if (roleMeta.role === "catalogue_manager") {
      return [
        { label: "Categories", value: summary.categories ?? 0 },
        { label: "Designs", value: summary.designs },
        { label: "Projects", value: summary.projects },
        { label: "Alerts", value: summary.unreadNotifications },
      ];
    }
    if (roleMeta.role === "advertising_manager") {
      return [
        { label: "Role", value: "Advertising" },
        { label: "Alerts", value: summary.unreadNotifications },
      ];
    }
    if (roleMeta.role === "staff") {
      return [
        { label: "Orders", value: summary.orders },
        { label: "Pending", value: summary.pendingOrders, tone: summary.pendingOrders > 0 ? "navy" : "green" },
        { label: "Customers", value: summary.customers },
        { label: "Feedback", value: summary.feedbacks },
      ];
    }
    return [
      { label: "Admins", value: summary.admins },
      { label: "Designs", value: summary.designs },
      { label: "Orders", value: summary.orders },
      { label: "Alerts", value: summary.unreadNotifications },
    ];
  })();

  const resolvedPrimary = primaryAction || headerAction || railPrimaryAction;
  const rawSecondary: ShellActionButton[] = actions
    ? actions
    : [railSecondaryLeft, railSecondaryRight, railTopAction, railPrimaryAction].filter(
        (item): item is ShellActionButton => Boolean(item)
      );

  const seenLabels = new Set<string>();
  if (resolvedPrimary) {
    seenLabels.add(resolvedPrimary.label.trim().toLowerCase());
  }
  const resolvedSecondary = rawSecondary.filter((item) => {
    const key = item.label.trim().toLowerCase();
    if (!key || seenLabels.has(key)) return false;
    seenLabels.add(key);
    return true;
  });

  const statGridCols =
    resolvedStats.length >= 5
      ? "grid-cols-2 sm:grid-cols-5"
      : resolvedStats.length === 3
      ? "grid-cols-1 sm:grid-cols-3"
      : resolvedStats.length === 2
      ? "grid-cols-2"
      : "grid-cols-2 sm:grid-cols-4";

  return (
    <ConfigProvider
      theme={{
        token: {
          colorPrimary: roleMeta.accentHex,
          colorLink: "#0e4b5d",
          borderRadius: 0,
          borderRadiusLG: 0,
          borderRadiusSM: 0,
          fontFamily: "'Inter', system-ui, sans-serif",
        },
      }}
    >
      <AntdApp>
        <div className="min-h-screen bg-[#F5F7FA] text-[#14171A] flex flex-col">
          {/* 2-Tier Sharp Architectural Header */}
          <header className="sticky top-0 z-40 bg-white border-b border-neutral-200">
            {/* Tier 1: Logo + Role Badge + Utility Controls */}
            <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 h-[64px] flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 shrink-0 min-w-0">
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(true)}
                  aria-label="Menu"
                  className="no-btn-fx lg:hidden w-9 h-9 rounded-none border border-neutral-300 bg-white flex items-center justify-center text-neutral-800 cursor-pointer shrink-0"
                >
                  <FiMenu className="text-[17px]" />
                </button>

                <Link
                  to="/admin-home"
                  aria-label="Portal Overview"
                  className="flex items-center no-underline shrink-0"
                >
                  <BrandLogo className="h-11 sm:h-[48px] w-auto block" />
                </Link>

                <span
                  className="hidden sm:inline-flex items-center gap-1.5 h-6 px-2.5 border border-neutral-200 bg-neutral-50 text-[10px] font-extrabold uppercase tracking-[0.12em] text-neutral-800"
                  data-testid="portal-role-badge"
                >
                  <span
                    aria-hidden="true"
                    className="w-1.5 h-1.5 shrink-0"
                    style={{ backgroundColor: roleMeta.accentHex }}
                  />
                  <span>{roleMeta.badgeLabel}</span>
                </span>
              </div>

              {/* Right Utility Bar */}
              <div className="flex items-center gap-1.5 shrink-0">
                <Notification />

                <Link
                  to="/"
                  title="Store"
                  aria-label="Store"
                  className="w-9 h-9 rounded-none bg-white border border-neutral-200 hover:border-neutral-900 text-neutral-700 hover:text-neutral-950 flex items-center justify-center transition-colors no-underline"
                >
                  <FiExternalLink className="text-[14px]" />
                </Link>

                <Link
                  to="/AdminSettings"
                  title="Settings"
                  aria-label="Settings"
                  className="w-9 h-9 rounded-none bg-white border border-neutral-200 hover:border-neutral-900 text-neutral-700 hover:text-neutral-950 flex items-center justify-center transition-colors no-underline"
                >
                  <FiSettings className="text-[14px]" />
                </Link>

                <button
                  type="button"
                  onClick={() => setResetOpen(true)}
                  title="Password"
                  aria-label="Password"
                  className="no-btn-fx hidden sm:flex w-9 h-9 rounded-none bg-white border border-neutral-200 hover:border-neutral-900 text-neutral-700 hover:text-neutral-950 items-center justify-center transition-colors cursor-pointer"
                >
                  <FiKey className="text-[14px]" />
                </button>

                <Link
                  to="/AdminAccount"
                  title="Account"
                  aria-label="Account"
                  className="inline-flex items-center gap-2 h-9 px-2.5 rounded-none border border-neutral-200 bg-white hover:border-neutral-900 transition-colors no-underline shrink-0"
                >
                  <img
                    src={adminPhoto}
                    alt={adminName}
                    referrerPolicy="no-referrer"
                    className="w-6 h-6 rounded-none object-cover border border-neutral-200 bg-neutral-100 block"
                  />
                  <span className="hidden md:inline text-xs font-bold text-neutral-800 max-w-[165px] truncate">
                    {adminName}
                  </span>
                </Link>

                <button
                  type="button"
                  onClick={handleLogout}
                  aria-label="Logout"
                  className="no-btn-fx inline-flex items-center justify-center gap-1.5 h-9 px-3 rounded-none border border-neutral-300 bg-white hover:border-[#E60000] hover:text-[#E60000] text-[11px] font-extrabold uppercase tracking-[0.1em] text-neutral-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <FiLogOut className="text-[13px]" />
                  <span className="hidden sm:inline">Logout</span>
                </button>
              </div>
            </div>

            {/* Tier 2: Role-Scoped Non-Overflowing Navigation Bar */}
            <div ref={navBarRef} className="hidden lg:block border-t border-neutral-200 bg-neutral-50">
              <nav
                aria-label="Portal Navigation"
                className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 h-11 flex items-center gap-1"
              >
                {directItems.map((item) => {
                  const isActive = activeNavKey === item.key;
                  return (
                    <Link
                      key={item.key}
                      to={item.path}
                      className={`relative h-11 inline-flex items-center gap-1.5 px-3 text-xs whitespace-nowrap shrink-0 no-underline transition-colors ${
                        isActive
                          ? "text-neutral-950 font-bold bg-white"
                          : "text-neutral-600 font-semibold hover:text-neutral-950 hover:bg-white/70"
                      }`}
                    >
                      <span style={isActive ? { color: roleMeta.accentHex } : undefined} className={isActive ? "" : "text-neutral-400"}>
                        {NAV_ICONS[item.key]}
                      </span>
                      <span>{item.label}</span>
                      {isActive && (
                        <span
                          aria-hidden="true"
                          className="absolute bottom-0 left-0 right-0 h-[2px]"
                          style={{ backgroundColor: roleMeta.accentHex }}
                        />
                      )}
                    </Link>
                  );
                })}

                {groups.map((group) => {
                  const isOpen = openGroupKey === group.key;
                  const hasActiveChild = group.items.some((i) => i.key === activeNavKey);
                  return (
                    <div key={group.key} className="relative h-11 flex items-center">
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        onClick={() => setOpenGroupKey((prev) => (prev === group.key ? null : group.key))}
                        className={`no-btn-fx relative h-11 inline-flex items-center gap-1.5 px-3 text-xs whitespace-nowrap cursor-pointer border-0 transition-colors ${
                          hasActiveChild || isOpen
                            ? "text-neutral-950 font-bold bg-white"
                            : "text-neutral-600 font-semibold hover:text-neutral-950 hover:bg-white/70 bg-transparent"
                        }`}
                      >
                        <span>{group.label}</span>
                        <FiChevronDown
                          className={`text-[12px] transition-transform ${isOpen ? "rotate-180" : ""}`}
                        />
                        {hasActiveChild && (
                          <span
                            aria-hidden="true"
                            className="absolute bottom-0 left-0 right-0 h-[2px]"
                            style={{ backgroundColor: roleMeta.accentHex }}
                          />
                        )}
                      </button>

                      {isOpen && (
                        <div className="absolute left-0 top-full mt-px min-w-[180px] bg-white border border-neutral-200 shadow-md z-50 py-1">
                          {group.items.map((sub) => {
                            const subActive = activeNavKey === sub.key;
                            return (
                              <Link
                                key={sub.key}
                                to={sub.path}
                                onClick={() => setOpenGroupKey(null)}
                                className={`flex items-center gap-2 px-3.5 py-2 text-xs no-underline transition-colors ${
                                  subActive
                                    ? "bg-neutral-100 text-neutral-950 font-bold"
                                    : "text-neutral-700 font-medium hover:bg-neutral-50 hover:text-neutral-950"
                                }`}
                              >
                                <span className={subActive ? "text-neutral-900" : "text-neutral-400"}>
                                  {NAV_ICONS[sub.key]}
                                </span>
                                <span>{sub.label}</span>
                              </Link>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </nav>
            </div>
          </header>

          {/* Single-Column Full-Width Workspace */}
          <main className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-5 flex-1 space-y-4">
            {/* Workspace Header Row */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h1 className="text-lg sm:text-xl font-extrabold uppercase tracking-[0.05em] text-neutral-950 m-0">
                {resolvedTitle}
              </h1>

              {(resolvedSecondary.length > 0 || resolvedPrimary) && (
                <div className="flex flex-wrap items-center gap-2">
                  {resolvedSecondary.map((action) => (
                    <button
                      key={action.label}
                      type="button"
                      onClick={action.onClick}
                      disabled={action.disabled || action.loading}
                      className="no-btn-fx inline-flex items-center gap-1.5 h-9 px-3.5 rounded-none bg-white border border-neutral-900 hover:bg-neutral-950 hover:text-white text-[11px] font-extrabold uppercase tracking-[0.1em] text-neutral-950 transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
                    >
                      {action.icon}
                      <span>{action.loading ? "..." : action.label}</span>
                    </button>
                  ))}

                  {resolvedPrimary && (
                    <button
                      type="button"
                      data-testid={resolvedPrimary.testId}
                      onClick={resolvedPrimary.onClick}
                      disabled={resolvedPrimary.disabled || resolvedPrimary.loading}
                      className="no-btn-fx inline-flex items-center gap-1.5 h-9 px-4 rounded-none bg-neutral-950 hover:bg-[#0e4b5d] border border-neutral-950 hover:border-[#0e4b5d] text-[11px] font-extrabold uppercase tracking-[0.1em] text-white transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
                    >
                      {resolvedPrimary.icon}
                      <span>{resolvedPrimary.loading ? "..." : resolvedPrimary.label}</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Hairline Metrics Strip */}
            {resolvedStats.length > 0 && (
              <div
                className={`grid ${statGridCols} bg-white border border-neutral-200 rounded-none divide-y sm:divide-y-0 sm:divide-x divide-neutral-200 overflow-hidden`}
              >
                {resolvedStats.map((stat) => {
                  const valueToneClass =
                    stat.tone === "green"
                      ? "text-emerald-700"
                      : stat.tone === "red"
                      ? "text-[#E60000]"
                      : stat.tone === "amber"
                      ? "text-amber-700"
                      : stat.tone === "navy"
                      ? "text-[#22577A]"
                      : "text-neutral-950";
                  return (
                    <div key={stat.label} className="px-4 py-2.5">
                      <div className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-neutral-500">
                        {stat.label}
                      </div>
                      <div
                        className={`mt-0.5 text-lg font-bold tracking-tight tabular-nums ${valueToneClass}`}
                      >
                        {stat.value}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Flat Workspace Surface */}
            <section className="bg-white rounded-none border border-neutral-200 p-4 sm:p-5 min-w-0">
              {children}
            </section>
          </main>

          {/* Mobile Drawer Navigation (Role-Scoped) */}
          <Drawer
            title={
              <div className="flex items-center gap-2">
                <BrandLogo className="h-9 w-auto block" />
                <span className="text-[10px] font-extrabold uppercase tracking-[0.1em] px-2 py-0.5 border border-neutral-200 bg-neutral-50 text-neutral-700">
                  {roleMeta.badgeLabel}
                </span>
              </div>
            }
            placement="left"
            open={mobileMenuOpen}
            onClose={() => setMobileMenuOpen(false)}
            width={260}
          >
            <div
              onTouchStart={(e) => {
                const t = e.touches[0];
                if (t) drawerTouchRef.current = { x: t.clientX, y: t.clientY, time: Date.now() };
              }}
              onTouchEnd={(e) => {
                const start = drawerTouchRef.current;
                const t = e.changedTouches[0];
                drawerTouchRef.current = null;
                if (!start || !t) return;
                if (
                  detectHorizontalSwipe(
                    start.x,
                    start.y,
                    t.clientX,
                    t.clientY,
                    Date.now() - start.time
                  ) === "left"
                ) {
                  setMobileMenuOpen(false);
                }
              }}
            >
              <div className="space-y-0.5">
                {authorizedNavItems.map((item) => {
                  const isActive = activeNavKey === item.key;
                  return (
                    <Link
                      key={item.key}
                      to={item.path}
                      onClick={() => setMobileMenuOpen(false)}
                      className={`flex items-center gap-2.5 px-3 py-2.5 min-h-[40px] rounded-none text-xs font-bold uppercase tracking-[0.06em] no-underline transition-colors ${
                        isActive
                          ? "bg-neutral-950 text-white"
                          : "text-neutral-700 hover:bg-neutral-100"
                      }`}
                    >
                      <span>{NAV_ICONS[item.key]}</span>
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </div>

              <div className="mt-5 pt-4 border-t border-neutral-200 space-y-2">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setResetOpen(true);
                  }}
                  className="no-btn-fx w-full min-h-[38px] flex items-center gap-2 px-3 py-2 rounded-none border border-neutral-300 text-xs font-bold uppercase tracking-[0.06em] text-neutral-800 cursor-pointer bg-white"
                >
                  <FiKey />
                  <span>Password</span>
                </button>
                <Link
                  to="/"
                  onClick={() => setMobileMenuOpen(false)}
                  className="w-full min-h-[38px] flex items-center gap-2 px-3 py-2 rounded-none border border-neutral-300 text-xs font-bold uppercase tracking-[0.06em] text-neutral-800 no-underline bg-white"
                >
                  <FiExternalLink />
                  <span>Store</span>
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="no-btn-fx w-full min-h-[38px] flex items-center gap-2 px-3 py-2 rounded-none bg-[#E60000] text-white text-xs font-bold uppercase tracking-[0.06em] cursor-pointer border-0"
                >
                  <FiLogOut />
                  <span>Logout</span>
                </button>
              </div>
            </div>
          </Drawer>

          {/* Global Password Reset Modal */}
          <Modal
            title={<span className="font-extrabold uppercase tracking-[0.06em] text-sm text-neutral-950">Password</span>}
            open={resetOpen}
            onCancel={() => setResetOpen(false)}
            footer={null}
            centered
            width="min(480px, calc(100vw - 24px))"
          >
            <PasswordReset onSuccess={() => setResetOpen(false)} />
          </Modal>
        </div>
      </AntdApp>
    </ConfigProvider>
  );
}
