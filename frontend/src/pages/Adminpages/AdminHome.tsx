import { useEffect, useState, type FormEvent } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { App as AntdApp, Modal } from "antd";
import {
  FiAward,
  FiBriefcase,
  FiDroplet,
  FiFilm,
  FiKey,
  FiLayers,
  FiMessageSquare,
  FiPhone,
  FiPlus,
  FiSave,
  FiShield,
  FiShoppingBag,
  FiSliders,
  FiStar,
  FiUsers,
  FiCheckCircle,
  FiArchive,
  FiLock,
  FiCpu,
  FiMail,
} from "react-icons/fi";
import AxiosConfig from "../../Context/AxiosConfig";
import { useSiteSettings } from "../../Context/SiteSettingsContext";
import AdminPortalShell, { type AdminSummaryStats } from "../../components/AdminPortalShell";
import AdminRegisterForm from "../AdminRegisterForm";
import ManageAllAdmins from "./ManageAllAdmins";
import PasswordReset from "../../components/PasswordReset";
import HomeSlideshowEditor from "../../components/HomeSlideshowEditor";
import HomeServicesEditor from "../../components/HomeServicesEditor";
import HomeTopPicksEditor from "../../components/HomeTopPicksEditor";
import HomeBrandsSpeedEditor from "../../components/HomeBrandsSpeedEditor";
import PageHeroColorsEditor from "../../components/PageHeroColorsEditor";
import ProductCardColorModal from "../../components/ProductCardColorModal";
import {
  DEFAULT_PARTNERS_RIBBON_SPEED,
  clampRibbonSpeed,
} from "../../../../shared/aboutContentHelpers";
import {
  validateSiteContactSettings,
  type SiteContactSettings,
} from "../../../../shared/footerConsultationHelpers";

interface AdminHomeProps {
  defaultMode?:
    | "team"
    | "register"
    | "contact"
    | "slideshow"
    | "services"
    | "top-picks"
    | "brands"
    | "colors";
}

function AdminHome({ defaultMode = "team" }: AdminHomeProps) {
  const { message } = AntdApp.useApp();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { contactSettings, updateContactSettings } = useSiteSettings();
  const [activeMode, setActiveMode] = useState<
    | "team"
    | "register"
    | "contact"
    | "slideshow"
    | "services"
    | "top-picks"
    | "brands"
    | "colors"
  >(() => {
    const t = searchParams.get("tab");
    if (
      t === "register" ||
      t === "slideshow" ||
      t === "services" ||
      t === "top-picks" ||
      t === "brands" ||
      t === "colors" ||
      t === "contact" ||
      t === "team"
    ) {
      return t;
    }
    return defaultMode;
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
  const [stats, setStats] = useState<AdminSummaryStats>({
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

  useEffect(() => {
    const requested = searchParams.get("tab");
    if (
      requested === "register" ||
      requested === "slideshow" ||
      requested === "services" ||
      requested === "top-picks" ||
      requested === "brands" ||
      requested === "colors" ||
      requested === "contact" ||
      requested === "team"
    ) {
      setActiveMode(requested);
    } else {
      setActiveMode(defaultMode);
    }
  }, [searchParams, defaultMode]);

  const handleSelectMode = (
    mode:
      | "team"
      | "register"
      | "contact"
      | "slideshow"
      | "services"
      | "top-picks"
      | "brands"
      | "colors"
  ) => {
    setActiveMode(mode);
    if (
      mode === "slideshow" ||
      mode === "services" ||
      mode === "top-picks" ||
      mode === "brands" ||
      mode === "colors" ||
      mode === "contact"
    ) {
      setSearchParams({ tab: mode });
    } else {
      setSearchParams({});
    }
  };

  const loadSummary = () => {
    AxiosConfig.get<AdminSummaryStats>("/admin/summary")
      .then((res) => {
        if (res.data) setStats(res.data);
      })
      .catch(() => {
        // Ignore transient failure
      });
    AxiosConfig.get<{ data?: { slides?: unknown[] } }>("/api/home-slideshow")
      .then((res) => {
        const slides = res.data?.data?.slides;
        if (Array.isArray(slides)) {
          setHeroSlidesCount(slides.length);
        }
      })
      .catch(() => {
        // Keep fallback count
      });
    AxiosConfig.get<{ data?: { items?: unknown[] } }>("/api/home-services")
      .then((res) => {
        const items = res.data?.data?.items;
        if (Array.isArray(items)) {
          setServicesCount(items.length);
        }
      })
      .catch(() => {
        // Keep fallback count
      });
    AxiosConfig.get<{ data?: { selectedProductIds?: unknown[] } }>(
      "/api/home-featured-products"
    )
      .then((res) => {
        const selected = res.data?.data?.selectedProductIds;
        if (Array.isArray(selected)) {
          setTopPicksCount(selected.length);
        }
      })
      .catch(() => {
        // Keep fallback count
      });
    AxiosConfig.get<{ partnersRibbonSpeed?: number }>("/about/partners")
      .then((res) => {
        if (typeof res.data?.partnersRibbonSpeed === "number") {
          setBrandsSpeed(
            clampRibbonSpeed(res.data.partnersRibbonSpeed, DEFAULT_PARTNERS_RIBBON_SPEED)
          );
        }
      })
      .catch(() => {
        // Keep fallback speed
      });
  };

  useEffect(() => {
    loadSummary();
  }, [adminRefresh]);

  useEffect(() => {
    setContactDraft(contactSettings);
  }, [contactSettings]);

  const handleSaveContactSettings = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const errs = validateSiteContactSettings(contactDraft);
    if (Object.keys(errs).length > 0) {
      message.error(Object.values(errs)[0] || "Please check contact fields.");
      return;
    }
    try {
      setSavingContact(true);
      await updateContactSettings(contactDraft);
      message.success("Phone number and contact channels updated.");
    } catch {
      message.error("Could not update contact settings.");
    } finally {
      setSavingContact(false);
    }
  };

  const metricRows = [
    {
      label: "Designs",
      value: stats.designs,
      path: "/ViewAllDesigns",
      icon: <FiLayers className="text-[#22577A]" />,
    },
    {
      label: "Customers",
      value: stats.customers,
      path: "/CustomerManager",
      icon: <FiUsers className="text-[#3393B8]" />,
    },
    {
      label: "Orders",
      value: stats.orders,
      path: "/OrdermanageAdmin",
      icon: <FiShoppingBag className="text-[#22577A]" />,
    },
    {
      label: "Projects",
      value: stats.projects,
      path: "/AddProjects",
      icon: <FiBriefcase className="text-[#3393B8]" />,
    },
  ];

  return (
    <AdminPortalShell
      sectionTitle="Overview"
      refreshTrigger={adminRefresh}
      stats={[
        { label: "Admins", value: stats.admins },
        { label: "Pending", value: stats.pendingOrders, tone: stats.pendingOrders > 0 ? "navy" : "green" },
        { label: "Completed", value: stats.completedOrders },
        { label: "Alerts", value: stats.unreadNotifications },
      ]}
      actions={[
        {
          label: "Designs",
          icon: <FiPlus className="text-[13px]" />,
          onClick: () => navigate("/DesignAdded"),
        },
        {
          label: "Orders",
          icon: <FiShoppingBag className="text-[13px]" />,
          onClick: () => navigate("/OrdermanageAdmin"),
        },
        {
          label: "About",
          icon: <FiSliders className="text-[13px]" />,
          onClick: () => navigate("/EditVisionMission"),
        },
        {
          label: "Password",
          icon: <FiKey className="text-[13px]" />,
          onClick: () => setResetModalOpen(true),
        },
      ]}
      primaryAction={{
        label: activeMode === "team" ? "Register" : "Admins",
        icon: <FiPlus className="text-[13px]" />,
        onClick: () =>
          handleSelectMode(activeMode === "team" ? "register" : "team"),
      }}
    >
      {/* Clean Hairline Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 border border-slate-200 rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-slate-200 mb-5 bg-slate-50/50">
        {metricRows.map((item) => (
          <button
            key={item.label}
            type="button"
            onClick={() => navigate(item.path)}
            className="p-3.5 text-left hover:bg-white transition-colors cursor-pointer first:rounded-tl-xl sm:first:rounded-l-xl last:rounded-br-xl sm:last:rounded-r-xl"
          >
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>{item.label}</span>
              {item.icon}
            </div>
            <div className="mt-1 text-xl font-bold text-slate-900 tabular-nums">
              {item.value}
            </div>
          </button>
        ))}
      </div>

      {/* Enterprise Operational Controls & Foundation Deck (Phases 001-010 & 3.5/3.6) */}
      <div className="mb-6 p-4 rounded-2xl bg-gradient-to-r from-slate-900 to-[#1b4353] text-white shadow-xs">
        <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
          <div>
            <span className="text-[11px] font-mono tracking-wider text-teal-300 uppercase font-bold">
              Stage A — System Foundation & Governance
            </span>
            <h3 className="text-sm font-bold text-white mt-0.5">
              Enterprise Control Engines & Four-Eyes Approvals
            </h3>
          </div>
          <span className="text-[11px] px-2 py-0.5 rounded-full bg-teal-500/20 text-teal-300 border border-teal-400/30 font-medium">
            10 Phases Active
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
          <button
            type="button"
            onClick={() => navigate("/AdminApprovals")}
            className="p-3 rounded-xl bg-white/10 hover:bg-white/15 transition-all text-left border border-white/10 cursor-pointer group"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-amber-300">Approvals</span>
              <FiCheckCircle className="w-4 h-4 text-amber-300 group-hover:scale-110 transition-transform" />
            </div>
            <p className="text-[11px] text-slate-300 mt-1">Secondary review</p>
          </button>

          <button
            type="button"
            onClick={() => navigate("/AdminGovernance")}
            className="p-3 rounded-xl bg-white/10 hover:bg-white/15 transition-all text-left border border-white/10 cursor-pointer group"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-teal-300">Biz Engine</span>
              <FiSliders className="w-4 h-4 text-teal-300 group-hover:scale-110 transition-transform" />
            </div>
            <p className="text-[11px] text-slate-300 mt-1">Models & flags</p>
          </button>

          <button
            type="button"
            onClick={() => navigate("/AdminVault")}
            className="p-3 rounded-xl bg-white/10 hover:bg-white/15 transition-all text-left border border-white/10 cursor-pointer group"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-sky-300">Doc Vault</span>
              <FiArchive className="w-4 h-4 text-sky-300 group-hover:scale-110 transition-transform" />
            </div>
            <p className="text-[11px] text-slate-300 mt-1">CAD & warranties</p>
          </button>

          <button
            type="button"
            onClick={() => navigate("/AdminPrivacy")}
            className="p-3 rounded-xl bg-white/10 hover:bg-white/15 transition-all text-left border border-white/10 cursor-pointer group"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-emerald-300">Privacy</span>
              <FiLock className="w-4 h-4 text-emerald-300 group-hover:scale-110 transition-transform" />
            </div>
            <p className="text-[11px] text-slate-300 mt-1">GDPR & consent</p>
          </button>

          <button
            type="button"
            onClick={() => navigate("/AdminInspection")}
            className="p-3 rounded-xl bg-white/10 hover:bg-white/15 transition-all text-left border border-white/10 cursor-pointer group col-span-2 sm:col-span-1"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-purple-300">Inspection</span>
              <FiCpu className="w-4 h-4 text-purple-300 group-hover:scale-110 transition-transform" />
            </div>
            <p className="text-[11px] text-slate-300 mt-1">Architecture & risks</p>
          </button>
        </div>
      </div>

      {/* Workspace Toolbar */}
      <div className="flex items-center justify-between flex-wrap gap-3 pb-4 mb-4 border-b border-slate-100">
        <h2 className="text-sm font-bold text-slate-900 m-0">
          {activeMode === "team"
            ? "Admins"
            : activeMode === "register"
            ? "Register"
            : activeMode === "slideshow"
            ? "Slideshow"
            : activeMode === "services"
            ? "Services"
            : activeMode === "top-picks"
            ? "Featured"
            : activeMode === "brands"
            ? "Brands Speed"
            : activeMode === "colors"
            ? "Colors"
            : "Contact"}
        </h2>

        <div className="inline-flex flex-wrap gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1">
          <button
            type="button"
            onClick={() => handleSelectMode("team")}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              activeMode === "team"
                ? "bg-white text-[#22577A] shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Admins ({stats.admins})
          </button>
          <button
            type="button"
            onClick={() => handleSelectMode("register")}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              activeMode === "register"
                ? "bg-white text-[#22577A] shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Register
          </button>
          <button
            type="button"
            onClick={() => handleSelectMode("slideshow")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              activeMode === "slideshow"
                ? "bg-white text-[#22577A] shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <FiFilm className="text-xs" />
            <span>Slideshow ({heroSlidesCount})</span>
          </button>
          <button
            type="button"
            onClick={() => handleSelectMode("services")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              activeMode === "services"
                ? "bg-white text-[#22577A] shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <FiLayers className="text-xs" />
            <span>Services ({servicesCount})</span>
          </button>
          <button
            type="button"
            onClick={() => handleSelectMode("top-picks")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              activeMode === "top-picks"
                ? "bg-white text-[#22577A] shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <FiStar className="text-xs" />
            <span>Featured ({topPicksCount})</span>
          </button>
          <button
            type="button"
            onClick={() => handleSelectMode("brands")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
              activeMode === "brands"
                ? "bg-white text-[#22577A] shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <FiAward className="text-xs" />
            <span>Brands ({brandsSpeed} px/s)</span>
          </button>
          <button
            type="button"
            onClick={() => navigate("/AdminFeedback")}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap text-slate-600 hover:text-[#22577A] hover:bg-white"
          >
            <FiMessageSquare className="text-xs" />
            <span>Feedback ({stats.feedbacks})</span>
          </button>
          <button
            type="button"
            onClick={() => handleSelectMode("colors")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              activeMode === "colors"
                ? "bg-white text-[#22577A] shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <FiDroplet className="text-xs" />
            <span>Colors</span>
          </button>
          <button
            type="button"
            onClick={() => handleSelectMode("contact")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              activeMode === "contact"
                ? "bg-white text-[#22577A] shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <FiPhone className="text-xs" />
            <span>Contact</span>
          </button>
          <button
            type="button"
            onClick={() => navigate("/AdminSecurity")}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap text-[#22577A] hover:bg-white"
          >
            <FiShield className="text-xs" />
            <span>Security</span>
          </button>
          <button
            type="button"
            onClick={() => navigate("/AdminEmails")}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap bg-teal-50 text-teal-800 hover:bg-teal-100"
          >
            <FiMail className="text-xs" />
            <span>Email Studio (245)</span>
          </button>
        </div>
      </div>

      {activeMode === "team" ? (
        <ManageAllAdmins
          refreshTrigger={adminRefresh}
          onCountChange={(count) =>
            setStats((prev) => ({ ...prev, admins: count }))
          }
        />
      ) : activeMode === "register" ? (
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
        <div className="space-y-6">
          <div className="bg-gradient-to-r from-teal-50 via-cyan-50 to-emerald-50 border border-teal-200 p-4 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-teal-800 font-bold text-sm">
                <FiSliders className="text-teal-600" />
                <span>Product Card &amp; Badge Themes</span>
              </div>
              <p className="text-xs text-slate-600 mt-1 max-w-xl">
                Customize global background, border, button, and animated parcel/gift badge colors for all catalog and deal cards.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setCardColorModalOpen(true)}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[#0e4b5d] hover:bg-[#093542] text-white text-xs font-bold transition-colors cursor-pointer shrink-0 shadow-xs"
            >
              <FiSliders className="text-xs" />
              <span>Customize Card Colors</span>
            </button>
          </div>
          <PageHeroColorsEditor />
        </div>
      ) : (
        <form onSubmit={handleSaveContactSettings} className="space-y-4 max-w-2xl">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="admin-contact-phone" className="block text-xs font-bold text-slate-700 mb-1">
                Phone
              </label>
              <input
                id="admin-contact-phone"
                type="tel"
                value={contactDraft.phone}
                onChange={(e) => setContactDraft((p) => ({ ...p, phone: e.target.value }))}
                placeholder="+94 76 081 8098"
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900 focus:outline-none focus:border-[#3393B8]"
              />
            </div>
            <div>
              <label htmlFor="admin-contact-whatsapp" className="block text-xs font-bold text-slate-700 mb-1">
                WhatsApp
              </label>
              <input
                id="admin-contact-whatsapp"
                type="text"
                value={contactDraft.whatsapp}
                onChange={(e) => setContactDraft((p) => ({ ...p, whatsapp: e.target.value }))}
                placeholder="94760818098"
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900 focus:outline-none focus:border-[#3393B8]"
              />
            </div>
            <div>
              <label htmlFor="admin-contact-email" className="block text-xs font-bold text-slate-700 mb-1">
                Email
              </label>
              <input
                id="admin-contact-email"
                type="email"
                value={contactDraft.email}
                onChange={(e) => setContactDraft((p) => ({ ...p, email: e.target.value }))}
                placeholder="innovistametal@gmail.com"
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900 focus:outline-none focus:border-[#3393B8]"
              />
            </div>
            <div>
              <label htmlFor="admin-contact-website" className="block text-xs font-bold text-slate-700 mb-1">
                Website
              </label>
              <input
                id="admin-contact-website"
                type="text"
                value={contactDraft.website}
                onChange={(e) => setContactDraft((p) => ({ ...p, website: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900 focus:outline-none focus:border-[#3393B8]"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="admin-contact-address" className="block text-xs font-bold text-slate-700 mb-1">
                Address
              </label>
              <input
                id="admin-contact-address"
                type="text"
                value={contactDraft.address}
                onChange={(e) => setContactDraft((p) => ({ ...p, address: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm text-slate-900 focus:outline-none focus:border-[#3393B8]"
              />
            </div>
          </div>
          <div className="pt-2">
            <button
              type="submit"
              disabled={savingContact}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-[#22577A] hover:bg-[#19435E] text-white text-xs font-semibold cursor-pointer disabled:opacity-60 border-0"
            >
              <FiSave className="text-xs" />
              <span>{savingContact ? "Saving..." : "Save"}</span>
            </button>
          </div>
        </form>
      )}

      <Modal
        title={<span className="font-bold text-slate-900">Password</span>}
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
    </AdminPortalShell>
  );
}

export default AdminHome;
