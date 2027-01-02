import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { App as AntdApp } from "antd";
import {
  KeyRound,
  LogOut,
  MonitorSmartphone,
  Palette,
  Phone,
  RefreshCw,
  Save,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  UserCheck,
  Users,
  type LucideIcon,
} from "lucide-react";
import AxiosConfig from "../../Context/AxiosConfig";
import { useAuth } from "../../Context/AuthContext";
import { useSiteSettings } from "../../Context/SiteSettingsContext";
import PasswordReset from "../PasswordReset";
import ManageAllAdmins from "../../pages/Adminpages/ManageAllAdmins";
import PageHeroColorsEditor from "../PageHeroColorsEditor";
import {
  fetchNonSecretSettings,
  saveNonSecretSettingsApi,
} from "../../lib/partnerOperationsApi";
import {
  validateSiteContactSettings,
  type SiteContactSettings,
} from "../../../../shared/footerConsultationHelpers";
import {
  DEFAULT_NON_SECRET_SETTINGS,
  type NonSecretPortalSettings,
} from "../../../../shared/partnerPortalHelpers";
import { getRolePortalMeta } from "../../../../shared/rolePortalConfig";
import type { AdminHubCategory } from "../../../../shared/hubCardConfig";

interface SessionRow {
  id: string;
  ipAddress?: string;
  userAgent?: string;
  createdAt?: string;
  expiresAt?: string;
  mfaVerified?: boolean;
}

export type AdminAccountPanelKey =
  | "profile"
  | "password"
  | "sessions"
  | "contact"
  | "portal-rules"
  | "team"
  | "theme-colors";

interface AdminAccountSettingsHubProps {
  initialFilter?: "all" | AdminHubCategory;
  initialPanel?: AdminAccountPanelKey;
  onOpenCardColors: () => void;
  onAdminsCountChange?: (count: number) => void;
  adminRefreshTrigger?: number;
}

interface SimpleHubTile {
  key: string;
  label: string;
  icon: LucideIcon;
  routeTo?: string;
  panel?: AdminAccountPanelKey;
  roles?: string[];
}

const ALL_HUB_TILES: SimpleHubTile[] = [
  { key: "profile", label: "Profile", icon: UserCheck, panel: "profile" },
  { key: "password", label: "Password", icon: KeyRound, panel: "password" },
  { key: "sessions", label: "Sessions", icon: MonitorSmartphone, panel: "sessions" },
  { key: "contact", label: "Contact", icon: Phone, panel: "contact", roles: ["admin"] },
  { key: "portal-rules", label: "Rules", icon: SlidersHorizontal, panel: "portal-rules", roles: ["admin"] },
  { key: "team", label: "Admins", icon: Users, panel: "team", roles: ["admin"] },
  { key: "security", label: "Security", icon: ShieldCheck, routeTo: "/AdminSecurity", roles: ["admin"] },
  {
    key: "theme-colors",
    label: "Colors",
    icon: Palette,
    panel: "theme-colors",
    roles: ["admin", "product_manager", "catalogue_manager"],
  },
  {
    key: "seasonal",
    label: "Seasonal",
    icon: Sparkles,
    routeTo: "/AdminSeasonalEffects",
    roles: ["admin", "advertising_manager"],
  },
];

const DEFAULT_AVATAR = "/assets/about/director.jpg";

export default function AdminAccountSettingsHub({
  initialPanel = "profile",
  onOpenCardColors,
  onAdminsCountChange,
  adminRefreshTrigger = 0,
}: AdminAccountSettingsHubProps) {
  const { message } = AntdApp.useApp();
  const navigate = useNavigate();
  const { user, updateUser } = useAuth();
  const { contactSettings, updateContactSettings } = useSiteSettings();

  const roleMeta = getRolePortalMeta(user?.role);
  const role = roleMeta.role;

  const visibleTiles = useMemo(
    () => ALL_HUB_TILES.filter((t) => !t.roles || t.roles.includes(role)),
    [role]
  );

  const [activePanel, setActivePanel] = useState<AdminAccountPanelKey>(() => {
    const allowed = visibleTiles.some((t) => t.panel === initialPanel);
    return allowed ? initialPanel : "profile";
  });

  const [profileName, setProfileName] = useState(user?.name || "");
  const [profilePhone, setProfilePhone] = useState(user?.phone || "");
  const [savingProfile, setSavingProfile] = useState(false);

  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [loadingSessions, setLoadingSessions] = useState(false);
  const [revokingId, setRevokingId] = useState<string | null>(null);

  const [contactDraft, setContactDraft] =
    useState<SiteContactSettings>(contactSettings);
  const [savingContact, setSavingContact] = useState(false);

  const [portalSettings, setPortalSettings] = useState<NonSecretPortalSettings>(
    DEFAULT_NON_SECRET_SETTINGS
  );
  const [regionsInput, setRegionsInput] = useState(
    DEFAULT_NON_SECRET_SETTINGS.supportedRegions.join(", ")
  );
  const [savingPortal, setSavingPortal] = useState(false);

  useEffect(() => {
    const allowed = visibleTiles.some((t) => t.panel === initialPanel);
    setActivePanel(allowed ? initialPanel : "profile");
  }, [initialPanel, visibleTiles]);

  useEffect(() => {
    setProfileName(user?.name || "");
    setProfilePhone(user?.phone || "");
  }, [user?.name, user?.phone]);

  useEffect(() => {
    setContactDraft(contactSettings);
  }, [contactSettings]);

  const loadSessions = useCallback(async () => {
    try {
      setLoadingSessions(true);
      const res = await AxiosConfig.get<{ data?: SessionRow[] }>("/api/v1/auth/sessions");
      setSessions(Array.isArray(res.data?.data) ? res.data.data : []);
    } catch {
      setSessions([]);
    } finally {
      setLoadingSessions(false);
    }
  }, []);

  const loadPortalSettings = useCallback(async () => {
    try {
      const data = await fetchNonSecretSettings();
      if (data) {
        setPortalSettings(data);
        setRegionsInput((data.supportedRegions || []).join(", "));
      }
    } catch {
      // Keep default values cleanly
    }
  }, []);

  useEffect(() => {
    if (activePanel === "sessions") {
      void loadSessions();
    } else if (activePanel === "portal-rules" && role === "admin") {
      void loadPortalSettings();
    }
  }, [activePanel, loadSessions, loadPortalSettings, role]);

  const handleSaveProfile = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const cleanName = profileName.trim();
    if (cleanName.length < 2) {
      message.error("Invalid name");
      return;
    }
    try {
      setSavingProfile(true);
      const res = await AxiosConfig.patch<{
        user?: { name?: string; phone?: string };
      }>("/api/auth/profile", {
        name: cleanName,
        phone: profilePhone.trim(),
      });
      if (user) {
        updateUser({
          name: res.data?.user?.name || cleanName,
          phone: res.data?.user?.phone ?? profilePhone.trim(),
        });
      }
      message.success("Saved");
    } catch {
      message.error("Save failed");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleRevokeSession = async (id: string) => {
    try {
      setRevokingId(id);
      await AxiosConfig.delete(`/api/v1/auth/sessions/${encodeURIComponent(id)}`);
      setSessions((prev) => prev.filter((s) => s.id !== id));
      message.success("Ended");
    } catch {
      message.error("Failed");
    } finally {
      setRevokingId(null);
    }
  };

  const handleSaveContact = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const errs = validateSiteContactSettings(contactDraft);
    if (Object.keys(errs).length > 0) {
      message.error(Object.values(errs)[0] || "Invalid fields");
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

  const handleSavePortal = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    try {
      setSavingPortal(true);
      const parsedRegions = regionsInput
        .split(",")
        .map((r) => r.trim())
        .filter(Boolean);
      const saved = await saveNonSecretSettingsApi({
        workingHours: portalSettings.workingHours,
        publicSupportNotice: portalSettings.publicSupportNotice,
        supportedRegions: parsedRegions,
        serviceCategoriesNote: portalSettings.serviceCategoriesNote,
        eligibilityRulesNote: portalSettings.eligibilityRulesNote,
        notificationTemplates: portalSettings.notificationTemplates,
      });
      if (saved) {
        setPortalSettings(saved);
        setRegionsInput((saved.supportedRegions || []).join(", "));
      }
      message.success("Saved");
    } catch {
      message.error("Save failed");
    } finally {
      setSavingPortal(false);
    }
  };

  const inputClass =
    "w-full px-3 py-2 rounded-none border border-neutral-300 text-sm text-neutral-900 focus:outline-none focus:border-neutral-900";

  return (
    <div className="space-y-5">
      {/* Simple Flat Role-Scoped Selector Strip */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-neutral-200 pb-4">
        {visibleTiles.map((tile) => {
          const Icon = tile.icon;
          const active = !tile.routeTo && activePanel === tile.panel;
          return (
            <button
              key={tile.key}
              type="button"
              onClick={() => {
                if (tile.routeTo) {
                  navigate(tile.routeTo);
                } else if (tile.panel) {
                  setActivePanel(tile.panel);
                }
              }}
              className={`no-btn-fx inline-flex items-center gap-1.5 px-3.5 py-2 rounded-none text-xs font-bold uppercase tracking-[0.06em] border cursor-pointer transition-colors ${
                active
                  ? "bg-neutral-950 text-white border-neutral-950"
                  : "bg-white text-neutral-700 border-neutral-200 hover:border-neutral-900 hover:text-neutral-950"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tile.label}</span>
            </button>
          );
        })}
      </div>

      {/* Active Workspace Panel */}
      <div id="admin-account-workspace" className="bg-white border border-neutral-200 p-5 space-y-5">
        {activePanel === "profile" && (
          <form onSubmit={handleSaveProfile} className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-4 bg-neutral-50 border border-neutral-200 p-4 flex items-center gap-3.5">
              <img
                src={user?.logo || DEFAULT_AVATAR}
                alt={user?.name || roleMeta.badgeLabel}
                referrerPolicy="no-referrer"
                className="w-14 h-14 rounded-none object-cover border border-neutral-200 bg-white shrink-0"
              />
              <div className="min-w-0">
                <div className="text-sm font-bold text-neutral-900 truncate">
                  {user?.name || roleMeta.badgeLabel}
                </div>
                <div className="text-xs text-neutral-500 truncate mt-0.5">
                  {user?.email || "—"}
                </div>
                <div className="mt-1.5 inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-[0.08em] text-neutral-800 bg-white border border-neutral-300 px-2 py-0.5">
                  {roleMeta.badgeLabel}
                </div>
              </div>
            </div>

            <div className="lg:col-span-8 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1">
                  <span className="text-xs font-bold text-neutral-700">Name</span>
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={profileName}
                    onChange={(e) => setProfileName(e.target.value)}
                    className={inputClass}
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-bold text-neutral-700">Phone</span>
                  <input
                    type="tel"
                    value={profilePhone}
                    onChange={(e) => setProfilePhone(e.target.value)}
                    placeholder="+94 76 081 8098"
                    className={inputClass}
                  />
                </label>
                <label className="sm:col-span-2 block space-y-1">
                  <span className="text-xs font-bold text-neutral-700">Email</span>
                  <input
                    type="email"
                    disabled
                    value={user?.email || ""}
                    className="w-full px-3 py-2 rounded-none border border-neutral-200 bg-neutral-50 text-sm text-neutral-500"
                  />
                </label>
              </div>
              <button
                type="submit"
                disabled={savingProfile}
                className="no-btn-fx inline-flex items-center gap-2 px-5 py-2 rounded-none bg-neutral-950 hover:bg-[#0e4b5d] text-white text-xs font-extrabold uppercase tracking-[0.1em] cursor-pointer disabled:opacity-60 border-0 transition-colors"
              >
                <Save className="w-3.5 h-3.5" />
                {savingProfile ? "Saving..." : "Save"}
              </button>
            </div>
          </form>
        )}

        {activePanel === "password" && (
          <div className="max-w-md">
            <PasswordReset />
          </div>
        )}

        {activePanel === "sessions" && (
          <div className="space-y-3">
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => void loadSessions()}
                disabled={loadingSessions}
                className="no-btn-fx inline-flex items-center gap-1.5 px-3 py-1.5 rounded-none border border-neutral-300 bg-white hover:border-neutral-900 text-xs font-bold text-neutral-800 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingSessions ? "animate-spin" : ""}`} />
                Refresh
              </button>
            </div>
            {sessions.length === 0 ? (
              <div className="p-5 bg-neutral-50 border border-neutral-200 text-center text-xs font-semibold text-neutral-500">
                {loadingSessions ? "Loading..." : "Active"}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {sessions.map((s) => (
                  <div
                    key={s.id}
                    className="p-3.5 border border-neutral-200 bg-neutral-50 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-neutral-900 truncate">
                        {s.ipAddress || "Device"}
                      </div>
                      <div className="text-[11px] text-neutral-500 truncate mt-0.5">
                        {s.userAgent || "Session"}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={revokingId === s.id}
                      onClick={() => void handleRevokeSession(s.id)}
                      className="no-btn-fx inline-flex items-center gap-1 px-3 py-1.5 rounded-none bg-white border border-rose-300 text-rose-700 hover:bg-rose-50 text-xs font-bold cursor-pointer shrink-0"
                    >
                      <LogOut className="w-3 h-3" />
                      End
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activePanel === "contact" && role === "admin" && (
          <form onSubmit={handleSaveContact} className="space-y-4 max-w-2xl">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block space-y-1">
                <span className="text-xs font-bold text-neutral-700">Phone</span>
                <input
                  type="tel"
                  value={contactDraft.phone}
                  onChange={(e) => setContactDraft((p) => ({ ...p, phone: e.target.value }))}
                  className={inputClass}
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-bold text-neutral-700">WhatsApp</span>
                <input
                  type="text"
                  value={contactDraft.whatsapp}
                  onChange={(e) => setContactDraft((p) => ({ ...p, whatsapp: e.target.value }))}
                  className={inputClass}
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-bold text-neutral-700">Email</span>
                <input
                  type="email"
                  value={contactDraft.email}
                  onChange={(e) => setContactDraft((p) => ({ ...p, email: e.target.value }))}
                  className={inputClass}
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-bold text-neutral-700">Website</span>
                <input
                  type="text"
                  value={contactDraft.website}
                  onChange={(e) => setContactDraft((p) => ({ ...p, website: e.target.value }))}
                  className={inputClass}
                />
              </label>
              <label className="sm:col-span-2 block space-y-1">
                <span className="text-xs font-bold text-neutral-700">Address</span>
                <input
                  type="text"
                  value={contactDraft.address}
                  onChange={(e) => setContactDraft((p) => ({ ...p, address: e.target.value }))}
                  className={inputClass}
                />
              </label>
            </div>
            <button
              type="submit"
              disabled={savingContact}
              className="no-btn-fx inline-flex items-center gap-2 px-5 py-2 rounded-none bg-neutral-950 hover:bg-[#0e4b5d] text-white text-xs font-extrabold uppercase tracking-[0.1em] cursor-pointer disabled:opacity-60 border-0"
            >
              <Save className="w-3.5 h-3.5" />
              {savingContact ? "Saving..." : "Save"}
            </button>
          </form>
        )}

        {activePanel === "portal-rules" && role === "admin" && (
          <form onSubmit={handleSavePortal} className="space-y-4 max-w-2xl">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block space-y-1">
                <span className="text-xs font-bold text-neutral-700">Hours</span>
                <input
                  type="text"
                  value={portalSettings.workingHours}
                  onChange={(e) =>
                    setPortalSettings((p) => ({ ...p, workingHours: e.target.value }))
                  }
                  className={inputClass}
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-bold text-neutral-700">Regions</span>
                <input
                  type="text"
                  value={regionsInput}
                  onChange={(e) => setRegionsInput(e.target.value)}
                  className={inputClass}
                />
              </label>
              <label className="sm:col-span-2 block space-y-1">
                <span className="text-xs font-bold text-neutral-700">Notice</span>
                <input
                  type="text"
                  value={portalSettings.publicSupportNotice}
                  onChange={(e) =>
                    setPortalSettings((p) => ({
                      ...p,
                      publicSupportNotice: e.target.value,
                    }))
                  }
                  className={inputClass}
                />
              </label>
            </div>
            <button
              type="submit"
              disabled={savingPortal}
              className="no-btn-fx inline-flex items-center gap-2 px-5 py-2 rounded-none bg-neutral-950 hover:bg-[#0e4b5d] text-white text-xs font-extrabold uppercase tracking-[0.1em] cursor-pointer disabled:opacity-60 border-0"
            >
              <Save className="w-3.5 h-3.5" />
              {savingPortal ? "Saving..." : "Save"}
            </button>
          </form>
        )}

        {activePanel === "team" && role === "admin" && (
          <ManageAllAdmins
            refreshTrigger={adminRefreshTrigger}
            onCountChange={onAdminsCountChange}
          />
        )}

        {activePanel === "theme-colors" && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 p-4 bg-neutral-50 border border-neutral-200">
              <div className="text-xs font-extrabold uppercase tracking-[0.06em] text-neutral-900">
                Card Colors
              </div>
              <button
                type="button"
                onClick={onOpenCardColors}
                className="no-btn-fx inline-flex items-center gap-2 px-4 py-2 rounded-none bg-neutral-950 hover:bg-[#0e4b5d] text-white text-xs font-bold uppercase tracking-[0.08em] cursor-pointer border-0"
              >
                <Palette className="w-3.5 h-3.5" />
                Edit
              </button>
            </div>
            <PageHeroColorsEditor />
          </div>
        )}
      </div>
    </div>
  );
}
