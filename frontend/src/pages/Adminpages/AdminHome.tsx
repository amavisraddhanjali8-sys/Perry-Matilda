import { useEffect, useState, type FormEvent } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { App as AntdApp, Modal } from "antd";
import {
  FiArchive,
  FiAward,
  FiBookOpen,
  FiBriefcase,
  FiCheckCircle,
  FiCpu,
  FiDroplet,
  FiExternalLink,
  FiFilm,
  FiFolder,
  FiImage,
  FiKey,
  FiLayers,
  FiLock,
  FiMail,
  FiMessageCircle,
  FiMessageSquare,
  FiPhone,
  FiPlus,
  FiSave,
  FiSettings,
  FiShield,
  FiShoppingBag,
  FiSliders,
  FiStar,
  FiSun,
  FiUser,
  FiUsers,
} from "react-icons/fi";
import AxiosConfig from "../../Context/AxiosConfig";
import { useAuth } from "../../Context/AuthContext";
import { useSiteSettings } from "../../Context/SiteSettingsContext";
import AdminPortalShell, {
  type AdminSummaryStats,
  type ShellActionButton,
  type ShellStatItem,
} from "../../components/AdminPortalShell";
import AdminAccountSettingsHub from "../../components/admin/AdminAccountSettingsHub";
import AdminRegisterForm from "../AdminRegisterForm";
import ManageAllAdmins from "./ManageAllAdmins";
import PasswordReset from "../../components/PasswordReset";
import HomeSlideshowEditor from "../../components/HomeSlideshowEditor";
import HomeServicesEditor from "../../components/HomeServicesEditor";
import HomeTopPicksEditor from "../../components/HomeTopPicksEditor";
import HomeBrandsSpeedEditor from "../../components/HomeBrandsSpeedEditor";
import PageHeroColorsEditor from "../../components/PageHeroColorsEditor";
import ProductCardColorModal from "../../components/ProductCardColorModal";
import DealsBannerEditorModal from "../../components/furnish/DealsBannerEditorModal";
import AdApprovalQueuePanel from "../../components/AdApprovalQueuePanel";
import {
  DEFAULT_PARTNERS_RIBBON_SPEED,
  clampRibbonSpeed,
} from "../../../../shared/aboutContentHelpers";
import {
  validateSiteContactSettings,
  type SiteContactSettings,
} from "../../../../shared/footerConsultationHelpers";
import {
  getRolePortalMeta,
  isHomeModeAuthorizedForRole,
} from "../../../../shared/rolePortalConfig";

type AdminHomeMode =
  | "account"
  | "settings"
  | "team"
  | "register"
  | "contact"
  | "slideshow"
  | "services"
  | "top-picks"
  | "brands"
  | "colors";

interface AdminHomeProps {
  defaultMode?: AdminHomeMode;
}

function isValidHomeMode(raw: string | null): raw is AdminHomeMode {
  return (
    raw === "account" ||
    raw === "settings" ||
    raw === "team" ||
    raw === "register" ||
    raw === "contact" ||
    raw === "slideshow" ||
    raw === "services" ||
    raw === "top-picks" ||
    raw === "brands" ||
    raw === "colors"
  );
}

function AdminHome({ defaultMode }: AdminHomeProps) {
  const { message } = AntdApp.useApp();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const { contactSettings, updateContactSettings } = useSiteSettings();

  const roleMeta = getRolePortalMeta(user?.role);
  const role = roleMeta.role;
  const fallbackMode = (defaultMode && isHomeModeAuthorizedForRole(defaultMode, role)
    ? defaultMode
    : roleMeta.defaultHomeMode) as AdminHomeMode;

  const [activeMode, setActiveMode] = useState<AdminHomeMode>(() => {
    const t = searchParams.get("tab");
    if (isValidHomeMode(t) && isHomeModeAuthorizedForRole(t, role)) {
      return t;
    }
    return fallbackMode;
  });

  const [heroSlidesCount, setHeroSlidesCount] = useState(6);
  const [servicesCount, setServicesCount] = useState(12);
  const [topPicksCount, setTopPicksCount] = useState(6);
  const [brandsSpeed, setBrandsSpeed] = useState(DEFAULT_PARTNERS_RIBBON_SPEED);
  const [contactDraft, setContactDraft] = useState<SiteContactSettings>(contactSettings);
  const [savingContact, setSavingContact] = useState(false);
  const [adminRefresh, setAdminRefresh] = useState(0);
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [cardColorModalOpen, setCardColorModalOpen] = useState(false);
  const [dealsBannerModalOpen, setDealsBannerModalOpen] = useState(false);
  const [stats, setStats] = useState<AdminSummaryStats>({
    admins: 0,
    designs: 0,
    categories: 0,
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

  useEffect(() => {
    const requested = searchParams.get("tab");
    if (isValidHomeMode(requested) && isHomeModeAuthorizedForRole(requested, role)) {
      setActiveMode(requested);
    } else {
      setActiveMode(fallbackMode);
    }
  }, [searchParams, fallbackMode, role]);

  const handleSelectMode = (mode: AdminHomeMode) => {
    if (!isHomeModeAuthorizedForRole(mode, role)) return;
    setActiveMode(mode);
    if (mode === fallbackMode) {
      setSearchParams({});
    } else {
      setSearchParams({ tab: mode });
    }
  };

  useEffect(() => {
    AxiosConfig.get<AdminSummaryStats>("/admin/summary")
      .then((res) => {
        if (res.data) setStats(res.data);
      })
      .catch(() => {});

    if (role === "admin" || role === "catalogue_manager" || role === "advertising_manager") {
      AxiosConfig.get<{ data?: { slides?: unknown[] } }>("/api/home-slideshow")
        .then((res) => {
          const slides = res.data?.data?.slides;
          if (Array.isArray(slides)) setHeroSlidesCount(slides.length);
        })
        .catch(() => {});
    }

    if (role === "admin" || role === "catalogue_manager") {
      AxiosConfig.get<{ data?: { items?: unknown[] } }>("/api/home-services")
        .then((res) => {
          const items = res.data?.data?.items;
          if (Array.isArray(items)) setServicesCount(items.length);
        })
        .catch(() => {});
      AxiosConfig.get<{ partnersRibbonSpeed?: number }>("/about/partners")
        .then((res) => {
          if (typeof res.data?.partnersRibbonSpeed === "number") {
            setBrandsSpeed(
              clampRibbonSpeed(res.data.partnersRibbonSpeed, DEFAULT_PARTNERS_RIBBON_SPEED)
            );
          }
        })
        .catch(() => {});
    }

    if (role === "admin" || role === "product_manager") {
      AxiosConfig.get<{ data?: { selectedProductIds?: unknown[] } }>(
        "/api/home-featured-products"
      )
        .then((res) => {
          const selected = res.data?.data?.selectedProductIds;
          if (Array.isArray(selected)) setTopPicksCount(selected.length);
        })
        .catch(() => {});
    }
  }, [adminRefresh, role]);

  useEffect(() => {
    setContactDraft(contactSettings);
  }, [contactSettings]);

  const handleSaveContactSettings = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const errs = validateSiteContactSettings(contactDraft);
    if (Object.keys(errs).length > 0) {
      message.error(Object.values(errs)[0] || "Check fields");
      return;
    }
    try {
      setSavingContact(true);
      await updateContactSettings(contactDraft);
      message.success("Saved");
    } catch {
      message.error("Save failed");
    } finally {
      setSavingContact(false);
    }
  };

  const isAccountOrSettings = activeMode === "account" || activeMode === "settings";

  // Role-specific KPI strip
  const shellStats: ShellStatItem[] = (() => {
    if (role === "product_manager") {
      return [
        { label: "Designs", value: stats.designs },
        { label: "Categories", value: stats.categories ?? 0 },
        { label: "Featured", value: topPicksCount, tone: "navy" },
        { label: "Alerts", value: stats.unreadNotifications },
      ];
    }
    if (role === "catalogue_manager") {
      return [
        { label: "Categories", value: stats.categories ?? 0 },
        { label: "Designs", value: stats.designs },
        { label: "Projects", value: stats.projects },
        { label: "Slides", value: heroSlidesCount, tone: "navy" },
      ];
    }
    if (role === "advertising_manager") {
      return [
        { label: "Slides", value: heroSlidesCount, tone: "navy" },
        { label: "Portal", value: "Advertising" },
        { label: "Mode", value: "Approval" },
        { label: "Alerts", value: stats.unreadNotifications },
      ];
    }
    if (role === "staff") {
      return [
        { label: "Orders", value: stats.orders },
        { label: "Pending", value: stats.pendingOrders, tone: stats.pendingOrders > 0 ? "navy" : "green" },
        { label: "Customers", value: stats.customers },
        { label: "Feedback", value: stats.feedbacks },
      ];
    }
    return [
      { label: "Admins", value: stats.admins },
      { label: "Pending", value: stats.pendingOrders, tone: stats.pendingOrders > 0 ? "navy" : "green" },
      { label: "Completed", value: stats.completedOrders },
      { label: "Alerts", value: stats.unreadNotifications },
    ];
  })();

  // Role-specific header actions
  const shellActions: ShellActionButton[] = (() => {
    if (role === "product_manager") {
      return [
        { label: "Designs", icon: <FiLayers className="text-[13px]" />, onClick: () => navigate("/ViewAllDesigns") },
        { label: "Categories", icon: <FiFolder className="text-[13px]" />, onClick: () => navigate("/ProductCategoriesAdmin") },
        { label: "Commerce", icon: <FiShoppingBag className="text-[13px]" />, onClick: () => navigate("/AdminCommerce") },
      ];
    }
    if (role === "catalogue_manager") {
      return [
        { label: "Designs", icon: <FiLayers className="text-[13px]" />, onClick: () => navigate("/ViewAllDesigns") },
        { label: "Projects", icon: <FiBriefcase className="text-[13px]" />, onClick: () => navigate("/AddProjects") },
        { label: "About", icon: <FiSliders className="text-[13px]" />, onClick: () => navigate("/EditVisionMission") },
      ];
    }
    if (role === "advertising_manager") {
      return [
        { label: "Deals", icon: <FiFilm className="text-[13px]" />, onClick: () => setDealsBannerModalOpen(true) },
        { label: "Seasonal", icon: <FiSun className="text-[13px]" />, onClick: () => navigate("/AdminSeasonalEffects") },
        { label: "Chatbot", icon: <FiMessageCircle className="text-[13px]" />, onClick: () => navigate("/ChatbotAdmin") },
      ];
    }
    if (role === "staff") {
      return [
        { label: "Customers", icon: <FiUsers className="text-[13px]" />, onClick: () => navigate("/CustomerManager") },
        { label: "Services", icon: <FiSliders className="text-[13px]" />, onClick: () => navigate("/AdminServiceCentre") },
        { label: "Password", icon: <FiKey className="text-[13px]" />, onClick: () => setResetModalOpen(true) },
      ];
    }
    return [
      { label: "Add Design", icon: <FiPlus className="text-[13px]" />, onClick: () => navigate("/DesignAdded") },
      { label: "Orders", icon: <FiShoppingBag className="text-[13px]" />, onClick: () => navigate("/OrdermanageAdmin") },
      { label: "Password", icon: <FiKey className="text-[13px]" />, onClick: () => setResetModalOpen(true) },
    ];
  })();

  const shellPrimaryAction: ShellActionButton | undefined = (() => {
    if (role === "product_manager") {
      return {
        label: "Add Design",
        icon: <FiPlus className="text-[13px]" />,
        onClick: () => navigate("/DesignAdded"),
      };
    }
    if (role === "catalogue_manager") {
      return {
        label: "Categories",
        icon: <FiFolder className="text-[13px]" />,
        onClick: () => navigate("/ProductCategoriesAdmin"),
      };
    }
    if (role === "advertising_manager") {
      return {
        label: "Ads",
        icon: <FiImage className="text-[13px]" />,
        onClick: () => navigate("/PageAdsAdmin"),
      };
    }
    if (role === "staff") {
      return {
        label: "Orders",
        icon: <FiShoppingBag className="text-[13px]" />,
        onClick: () => navigate("/OrdermanageAdmin"),
      };
    }
    return {
      label: activeMode === "team" ? "Register" : "Admins",
      icon: <FiPlus className="text-[13px]" />,
      onClick: () => handleSelectMode(activeMode === "team" ? "register" : "team"),
    };
  })();

  // Role-specific quick access tiles
  const quickTiles = (() => {
    if (role === "product_manager") {
      return [
        { label: "Designs", value: stats.designs, path: "/ViewAllDesigns", icon: <FiLayers /> },
        { label: "Add Design", value: "+", path: "/DesignAdded", icon: <FiPlus /> },
        { label: "Categories", value: stats.categories ?? 0, path: "/ProductCategoriesAdmin", icon: <FiFolder /> },
        { label: "Commerce", value: "Live", path: "/AdminCommerce", icon: <FiShoppingBag /> },
        { label: "Approvals", value: "Queue", path: "/AdminApprovals", icon: <FiCheckCircle /> },
      ];
    }
    if (role === "catalogue_manager") {
      return [
        { label: "Categories", value: stats.categories ?? 0, path: "/ProductCategoriesAdmin", icon: <FiFolder /> },
        { label: "Designs", value: stats.designs, path: "/ViewAllDesigns", icon: <FiLayers /> },
        { label: "Projects", value: stats.projects, path: "/AddProjects", icon: <FiBriefcase /> },
        { label: "About", value: "CMS", path: "/EditVisionMission", icon: <FiSliders /> },
        { label: "Blogs", value: "Posts", path: "/BlogsAdmin", icon: <FiBookOpen /> },
        { label: "Portals", value: "Links", path: "/PortalsAdmin", icon: <FiExternalLink /> },
      ];
    }
    if (role === "advertising_manager") {
      return [
        { label: "Ads", value: "Banners", path: "/PageAdsAdmin?mode=popups", icon: <FiImage /> },
        { label: "Ribbon", value: "Top", path: "/PageAdsAdmin?mode=ribbon", icon: <FiSliders /> },
        { label: "Promo Cards", value: "LKR", path: "/PageAdsAdmin?mode=promocards", icon: <FiStar /> },
        { label: "Seasonal", value: "Motion", path: "/AdminSeasonalEffects", icon: <FiSun /> },
        { label: "Blogs", value: "Posts", path: "/BlogsAdmin", icon: <FiBookOpen /> },
        { label: "Chatbot", value: "FAQ", path: "/ChatbotAdmin", icon: <FiMessageCircle /> },
      ];
    }
    if (role === "staff") {
      return [
        { label: "Orders", value: stats.orders, path: "/OrdermanageAdmin", icon: <FiShoppingBag /> },
        { label: "Customers", value: stats.customers, path: "/CustomerManager", icon: <FiUsers /> },
        { label: "Services", value: "Desk", path: "/AdminServiceCentre", icon: <FiSliders /> },
        { label: "Feedback", value: stats.feedbacks, path: "/AdminFeedback", icon: <FiMessageSquare /> },
      ];
    }
    return [
      { label: "Designs", value: stats.designs, path: "/ViewAllDesigns", icon: <FiLayers /> },
      { label: "Customers", value: stats.customers, path: "/CustomerManager", icon: <FiUsers /> },
      { label: "Orders", value: stats.orders, path: "/OrdermanageAdmin", icon: <FiShoppingBag /> },
      { label: "Projects", value: stats.projects, path: "/AddProjects", icon: <FiBriefcase /> },
    ];
  })();

  const modeTitleMap: Record<AdminHomeMode, string> = {
    account: "Account",
    settings: "Settings",
    team: "Admins",
    register: "Register",
    slideshow: "Slideshow",
    services: "Services",
    "top-picks": "Featured",
    brands: "Brands",
    colors: "Colors",
    contact: "Contact",
  };

  const tabButtonClass = (active: boolean) =>
    `no-btn-fx inline-flex items-center gap-1.5 px-3 py-1.5 rounded-none text-xs font-bold transition-colors cursor-pointer whitespace-nowrap border ${
      active
        ? "bg-neutral-950 text-white border-neutral-950"
        : "bg-white text-neutral-700 border-neutral-200 hover:border-neutral-900 hover:text-neutral-950"
    }`;

  return (
    <AdminPortalShell
      sectionTitle={
        activeMode === "account"
          ? "Account"
          : activeMode === "settings"
          ? "Settings"
          : role === "admin"
          ? "Overview"
          : `${roleMeta.portalLabel} Overview`
      }
      refreshTrigger={adminRefresh}
      stats={shellStats}
      actions={shellActions}
      primaryAction={shellPrimaryAction}
    >
      {/* Role-Specific Quick Access Grid */}
      {!isAccountOrSettings && (
        <div
          className={`grid grid-cols-2 ${
            quickTiles.length >= 6
              ? "sm:grid-cols-3 lg:grid-cols-6"
              : quickTiles.length === 5
              ? "sm:grid-cols-5"
              : "sm:grid-cols-4"
          } border border-neutral-200 divide-y sm:divide-y-0 sm:divide-x divide-neutral-200 mb-5 bg-neutral-50/50`}
        >
          {quickTiles.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => navigate(item.path)}
              className="no-btn-fx p-3.5 text-left hover:bg-white transition-colors cursor-pointer border-0 bg-transparent"
            >
              <div className="flex items-center justify-between text-[10px] font-extrabold uppercase tracking-[0.08em] text-neutral-500">
                <span>{item.label}</span>
                <span style={{ color: roleMeta.accentHex }}>{item.icon}</span>
              </div>
              <div className="mt-1 text-lg font-bold text-neutral-950 tabular-nums">
                {item.value}
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Admin-Only Control Deck */}
      {!isAccountOrSettings && role === "admin" && (
        <div className="mb-5 p-3.5 rounded-none bg-neutral-950 text-white border border-neutral-900">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {[
              { label: "Approvals", path: "/AdminApprovals", icon: <FiCheckCircle className="w-3.5 h-3.5 text-amber-300" /> },
              { label: "Governance", path: "/AdminGovernance", icon: <FiSliders className="w-3.5 h-3.5 text-teal-300" /> },
              { label: "Vault", path: "/AdminVault", icon: <FiArchive className="w-3.5 h-3.5 text-sky-300" /> },
              { label: "Privacy", path: "/AdminPrivacy", icon: <FiLock className="w-3.5 h-3.5 text-emerald-300" /> },
              { label: "Inspection", path: "/AdminInspection", icon: <FiCpu className="w-3.5 h-3.5 text-purple-300" /> },
            ].map((ctrl) => (
              <button
                key={ctrl.label}
                type="button"
                onClick={() => navigate(ctrl.path)}
                className="no-btn-fx px-3 py-2.5 rounded-none bg-white/10 hover:bg-white/15 transition-colors text-left border border-white/15 cursor-pointer flex items-center justify-between"
              >
                <span className="text-[11px] font-extrabold uppercase tracking-[0.08em] text-white">
                  {ctrl.label}
                </span>
                {ctrl.icon}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Advertising Manager Live Ad Approval Queue */}
      {!isAccountOrSettings && role === "advertising_manager" && (
        <div className="mb-5">
          <AdApprovalQueuePanel compact />
        </div>
      )}

      {/* Role-Scoped Workspace Toolbar */}
      <div className="flex items-center justify-between flex-wrap gap-3 pb-3.5 mb-4 border-b border-neutral-200">
        <h2 className="text-xs font-extrabold uppercase tracking-[0.08em] text-neutral-950 m-0">
          {modeTitleMap[activeMode]}
        </h2>

        <div className="flex flex-wrap gap-1.5">
          {role === "admin" && (
            <>
              <button type="button" onClick={() => handleSelectMode("team")} className={tabButtonClass(activeMode === "team")}>
                Admins ({stats.admins})
              </button>
              <button type="button" onClick={() => handleSelectMode("register")} className={tabButtonClass(activeMode === "register")}>
                Register
              </button>
            </>
          )}

          {(role === "admin" || role === "catalogue_manager" || role === "advertising_manager") && (
            <button type="button" onClick={() => handleSelectMode("slideshow")} className={tabButtonClass(activeMode === "slideshow")}>
              <FiFilm className="text-xs" />
              <span>Slides ({heroSlidesCount})</span>
            </button>
          )}

          {(role === "admin" || role === "catalogue_manager") && (
            <button type="button" onClick={() => handleSelectMode("services")} className={tabButtonClass(activeMode === "services")}>
              <FiLayers className="text-xs" />
              <span>Services ({servicesCount})</span>
            </button>
          )}

          {(role === "admin" || role === "product_manager") && (
            <button type="button" onClick={() => handleSelectMode("top-picks")} className={tabButtonClass(activeMode === "top-picks")}>
              <FiStar className="text-xs" />
              <span>Featured ({topPicksCount})</span>
            </button>
          )}

          {(role === "admin" || role === "catalogue_manager") && (
            <button type="button" onClick={() => handleSelectMode("brands")} className={tabButtonClass(activeMode === "brands")}>
              <FiAward className="text-xs" />
              <span>Brands ({brandsSpeed})</span>
            </button>
          )}

          {(role === "admin" || role === "product_manager" || role === "catalogue_manager") && (
            <button type="button" onClick={() => handleSelectMode("colors")} className={tabButtonClass(activeMode === "colors")}>
              <FiDroplet className="text-xs" />
              <span>Colors</span>
            </button>
          )}

          {(role === "admin" || role === "advertising_manager") && (
            <button
              type="button"
              onClick={() => setDealsBannerModalOpen(true)}
              className={tabButtonClass(false)}
            >
              <FiFilm className="text-xs" />
              <span>Deals Banners</span>
            </button>
          )}

          {role === "admin" && (
            <>
              <button type="button" onClick={() => handleSelectMode("contact")} className={tabButtonClass(activeMode === "contact")}>
                <FiPhone className="text-xs" />
                <span>Contact</span>
              </button>
              <button type="button" onClick={() => navigate("/AdminFeedback")} className={tabButtonClass(false)}>
                <FiMessageSquare className="text-xs" />
                <span>Feedback ({stats.feedbacks})</span>
              </button>
              <button type="button" onClick={() => navigate("/AdminSecurity")} className={tabButtonClass(false)}>
                <FiShield className="text-xs" />
                <span>Security</span>
              </button>
              <button type="button" onClick={() => navigate("/AdminEmails")} className={tabButtonClass(false)}>
                <FiMail className="text-xs" />
                <span>Emails</span>
              </button>
            </>
          )}

          <button type="button" onClick={() => handleSelectMode("account")} className={tabButtonClass(activeMode === "account")}>
            <FiUser className="text-xs" />
            <span>Account</span>
          </button>
          <button type="button" onClick={() => handleSelectMode("settings")} className={tabButtonClass(activeMode === "settings")}>
            <FiSettings className="text-xs" />
            <span>Settings</span>
          </button>
        </div>
      </div>

      {/* Role-Scoped Active Mode Content */}
      {activeMode === "account" || activeMode === "settings" ? (
        <AdminAccountSettingsHub
          initialFilter={activeMode === "settings" ? "settings" : "all"}
          initialPanel={activeMode === "settings" && role === "admin" ? "contact" : "profile"}
          onOpenCardColors={() => setCardColorModalOpen(true)}
          onAdminsCountChange={(count) =>
            setStats((prev) => ({ ...prev, admins: count }))
          }
          adminRefreshTrigger={adminRefresh}
        />
      ) : activeMode === "team" && role === "admin" ? (
        <ManageAllAdmins
          refreshTrigger={adminRefresh}
          onCountChange={(count) =>
            setStats((prev) => ({ ...prev, admins: count }))
          }
        />
      ) : activeMode === "register" && role === "admin" ? (
        <AdminRegisterForm
          onSuccess={() => {
            setAdminRefresh((c) => c + 1);
            handleSelectMode("team");
          }}
        />
      ) : activeMode === "slideshow" ? (
        <HomeSlideshowEditor
          onCountChange={(count) => setHeroSlidesCount(count)}
        />
      ) : activeMode === "services" ? (
        <HomeServicesEditor
          onCountChange={(count) => setServicesCount(count)}
        />
      ) : activeMode === "top-picks" ? (
        <HomeTopPicksEditor
          onCountChange={(count) => setTopPicksCount(count)}
        />
      ) : activeMode === "brands" ? (
        <HomeBrandsSpeedEditor onSpeedSaved={setBrandsSpeed} />
      ) : activeMode === "colors" ? (
        <div className="space-y-5">
          <div className="bg-neutral-50 border border-neutral-200 p-4 rounded-none flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-neutral-950 font-extrabold uppercase tracking-[0.06em] text-xs">
              <FiSliders className="text-[#0e4b5d]" />
              <span>Card Colors</span>
            </div>
            <button
              type="button"
              onClick={() => setCardColorModalOpen(true)}
              className="no-btn-fx inline-flex items-center justify-center gap-2 px-4 py-2 rounded-none bg-neutral-950 hover:bg-[#0e4b5d] text-white text-[11px] font-extrabold uppercase tracking-[0.1em] transition-colors cursor-pointer shrink-0 border-0"
            >
              <FiSliders className="text-xs" />
              <span>Edit Colors</span>
            </button>
          </div>
          <PageHeroColorsEditor />
        </div>
      ) : (
        <form onSubmit={handleSaveContactSettings} className="space-y-4 max-w-2xl">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="admin-contact-phone" className="block text-xs font-bold text-neutral-700 mb-1">
                Phone
              </label>
              <input
                id="admin-contact-phone"
                type="tel"
                value={contactDraft.phone}
                onChange={(e) => setContactDraft((p) => ({ ...p, phone: e.target.value }))}
                placeholder="+94 76 081 8098"
                className="w-full px-3 py-2 rounded-none border border-neutral-300 text-sm text-neutral-900 focus:outline-none focus:border-neutral-900"
              />
            </div>
            <div>
              <label htmlFor="admin-contact-whatsapp" className="block text-xs font-bold text-neutral-700 mb-1">
                WhatsApp
              </label>
              <input
                id="admin-contact-whatsapp"
                type="text"
                value={contactDraft.whatsapp}
                onChange={(e) => setContactDraft((p) => ({ ...p, whatsapp: e.target.value }))}
                placeholder="94760818098"
                className="w-full px-3 py-2 rounded-none border border-neutral-300 text-sm text-neutral-900 focus:outline-none focus:border-neutral-900"
              />
            </div>
            <div>
              <label htmlFor="admin-contact-email" className="block text-xs font-bold text-neutral-700 mb-1">
                Email
              </label>
              <input
                id="admin-contact-email"
                type="email"
                value={contactDraft.email}
                onChange={(e) => setContactDraft((p) => ({ ...p, email: e.target.value }))}
                placeholder="innovistametal@gmail.com"
                className="w-full px-3 py-2 rounded-none border border-neutral-300 text-sm text-neutral-900 focus:outline-none focus:border-neutral-900"
              />
            </div>
            <div>
              <label htmlFor="admin-contact-website" className="block text-xs font-bold text-neutral-700 mb-1">
                Website
              </label>
              <input
                id="admin-contact-website"
                type="text"
                value={contactDraft.website}
                onChange={(e) => setContactDraft((p) => ({ ...p, website: e.target.value }))}
                className="w-full px-3 py-2 rounded-none border border-neutral-300 text-sm text-neutral-900 focus:outline-none focus:border-neutral-900"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="admin-contact-address" className="block text-xs font-bold text-neutral-700 mb-1">
                Address
              </label>
              <input
                id="admin-contact-address"
                type="text"
                value={contactDraft.address}
                onChange={(e) => setContactDraft((p) => ({ ...p, address: e.target.value }))}
                className="w-full px-3 py-2 rounded-none border border-neutral-300 text-sm text-neutral-900 focus:outline-none focus:border-neutral-900"
              />
            </div>
          </div>
          <div className="pt-2">
            <button
              type="submit"
              disabled={savingContact}
              className="no-btn-fx inline-flex items-center gap-2 px-5 py-2.5 rounded-none bg-neutral-950 hover:bg-[#0e4b5d] text-white text-[11px] font-extrabold uppercase tracking-[0.12em] cursor-pointer disabled:opacity-60 border-0 transition-colors"
            >
              <FiSave className="text-xs" />
              <span>{savingContact ? "Saving..." : "Save"}</span>
            </button>
          </div>
        </form>
      )}

      <Modal
        title={<span className="font-extrabold uppercase tracking-[0.06em] text-sm text-neutral-950">Password</span>}
        open={resetModalOpen}
        onCancel={() => setResetModalOpen(false)}
        footer={null}
        centered
      >
        <PasswordReset onSuccess={() => setResetModalOpen(false)} />
      </Modal>

      <ProductCardColorModal
        open={cardColorModalOpen}
        onClose={() => setCardColorModalOpen(false)}
      />

      <DealsBannerEditorModal
        open={dealsBannerModalOpen}
        onClose={() => setDealsBannerModalOpen(false)}
      />
    </AdminPortalShell>
  );
}

export default AdminHome;
