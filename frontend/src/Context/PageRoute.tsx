import { Suspense, lazy, useEffect, type ComponentType, type ReactNode } from "react";
import { HashRouter as Router, Routes, Route, Navigate, useLocation, useParams } from "react-router-dom";
import { App as AntdApp, ConfigProvider, Spin } from "antd";
import { MotionConfig, motion } from "framer-motion";
import ScrollToTop from "../components/ScrollToTop";
import FloatingChatbotWidget from "../components/FloatingChatbotWidget";
import InnovistaLoader, { InnovistaSpinIndicator } from "../components/InnovistaLoader";
import Home from "../pages/Home";
import { AuthProvider, useAuth } from "./AuthContext";
import { FirebaseProvider } from "./FirebaseContext";
import { SiteSettingsProvider } from "./SiteSettingsContext";
import { SiteVisitSlotProvider } from "./SiteVisitSlotContext";
import { FurnitureProvider } from "./FurnitureContext";
import FurnishNavbar from "../components/furnish/FurnishNavbar";
import FurnishFooter from "../components/furnish/FurnishFooter";
import FurnishCartDrawer from "../components/furnish/FurnishCartDrawer";
import FurnishWishlistDrawer from "../components/furnish/FurnishWishlistDrawer";
import BookingToastContainer from "../components/BookingToastContainer";
import {
  SeasonalCanvasOverlay,
  SeasonalEffectsProvider,
} from "../components/SeasonalEffectsOverlay";
import { isAdminPortalPath } from "../utils/adminPortalHelpers";
import { isOperatorRole } from "../../../shared/roleHelpers";
import { isRouteAuthorizedForRole } from "../../../shared/rolePortalConfig";
import {
  canAccessAccountPortal,
  type AccountPortalKind,
} from "../../../shared/visitorAccessHelpers";

function isDynamicImportFetchError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err || "");
  return (
    msg.includes("Failed to fetch dynamically imported module") ||
    msg.includes("Importing a module script failed") ||
    msg.includes("error loading dynamically imported module") ||
    msg.includes("Loading chunk") ||
    msg.includes("Outdated Optimize Dep")
  );
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function lazyWithRetry<T extends ComponentType<any>>(
  factory: () => Promise<{ default: T }>
) {
  return lazy(async () => {
    const retryDelays = [350, 900];
    let lastError: unknown;
    for (let attempt = 0; attempt <= retryDelays.length; attempt += 1) {
      try {
        return await factory();
      } catch (err) {
        lastError = err;
        if (!isDynamicImportFetchError(err) || attempt === retryDelays.length) {
          break;
        }
        await new Promise((resolve) => window.setTimeout(resolve, retryDelays[attempt]));
      }
    }

    if (isDynamicImportFetchError(lastError) && typeof window !== "undefined") {
      try {
        const key = "pm_lazy_module_reload_ts";
        const prev = Number(window.sessionStorage.getItem(key) || "0");
        if (!Number.isFinite(prev) || Date.now() - prev > 15_000) {
          window.sessionStorage.setItem(key, String(Date.now()));
          window.location.reload();
          return new Promise<{ default: T }>(() => {});
        }
      } catch {
        // Fall through to error boundary if sessionStorage is unavailable
      }
    }

    throw lastError;
  });
}

const Products = lazyWithRetry(() => import("../pages/Products"));
const Shop = lazyWithRetry(() => import("../pages/Shop"));
const Projects = lazyWithRetry(() => import("../pages/Projects"));
const About = lazyWithRetry(() => import("../pages/About"));
const Resources = lazyWithRetry(() => import("../pages/Resources"));
const Contact = lazyWithRetry(() => import("../pages/Contact"));
const AdminLogin = lazyWithRetry(() => import("../pages/Adminpages/AdminLogin"));
const AdminHome = lazyWithRetry(() => import("../pages/Adminpages/AdminHome"));
const DesignAdded = lazyWithRetry(() => import("../pages/DesignAdded"));
const ViewAllDesigns = lazyWithRetry(() => import("../pages/ViewAllDesigns"));
const CustomerManager = lazyWithRetry(() => import("../pages/CustomerManager"));
const CustomerVerify = lazyWithRetry(() => import("../pages/CustomerVerify"));
const OrdermanageAdmin = lazyWithRetry(() => import("../pages/Adminpages/OrdermanageAdmin"));
const AdminFeedback = lazyWithRetry(() => import("../pages/Adminpages/AdminFeedback"));
const Notification = lazyWithRetry(() => import("../pages/Adminpages/Notification"));
const ProductDetails = lazyWithRetry(() => import("../pages/ProductDetails"));
const AddProjects = lazyWithRetry(() => import("../pages/Adminpages/AddProjects"));
const CategoryLanding = lazyWithRetry(() => import("../pages/CategoryLanding"));
const ProductCategoriesAdmin = lazyWithRetry(() => import("../pages/Adminpages/ProductCategoriesAdmin"));
const PageAdsAdmin = lazyWithRetry(() => import("../pages/Adminpages/PageAdsAdmin"));
const PortalsAdmin = lazyWithRetry(() => import("../pages/Adminpages/PortalsAdmin"));
const OrderCart = lazyWithRetry(() => import("../pages/OrderCart"));
const Milestones = lazyWithRetry(() => import("../pages/Milestones"));
const RequestQuotePage = lazyWithRetry(() => import("../pages/RequestQuotePage"));
const EditVisionMission = lazyWithRetry(() => import("../pages/Adminpages/EditVisionMission"));
const BlogsAdmin = lazyWithRetry(() => import("../pages/Adminpages/BlogsAdmin"));
const ProfileLogin = lazyWithRetry(() => import("../pages/ProfileLogin"));
const UserProfile = lazyWithRetry(() => import("../pages/UserProfile"));
const ChatbotAdmin = lazyWithRetry(() => import("../pages/Adminpages/ChatbotAdmin"));
const AdminSecurityAudit = lazyWithRetry(() => import("../pages/Adminpages/AdminSecurityAudit"));
const AdminApprovals = lazyWithRetry(() => import("../pages/Adminpages/AdminApprovals"));
const AdminGovernance = lazyWithRetry(() => import("../pages/Adminpages/AdminGovernance"));
const AdminVault = lazyWithRetry(() => import("../pages/Adminpages/AdminVault"));
const AdminPrivacy = lazyWithRetry(() => import("../pages/Adminpages/AdminPrivacy"));
const AdminInspection = lazyWithRetry(() => import("../pages/Adminpages/AdminInspection"));
const AdminCommerce = lazyWithRetry(() => import("../pages/Adminpages/AdminCommerce"));
const AdminFinancialControls = lazyWithRetry(() => import("../pages/Adminpages/AdminFinancialControls"));
const AdminLifecycle = lazyWithRetry(() => import("../pages/Adminpages/AdminLifecycle"));
const AdminCrmComms = lazyWithRetry(() => import("../pages/Adminpages/AdminCrmComms"));
const AdminEnterpriseOps = lazyWithRetry(() => import("../pages/Adminpages/AdminEnterpriseOps"));
const AdminEmails = lazyWithRetry(() => import("../pages/Adminpages/AdminEmails"));
const AdminSeasonalEffects = lazyWithRetry(() => import("../pages/Adminpages/AdminSeasonalEffects"));
const Checkout = lazyWithRetry(() => import("../pages/Checkout"));
const OrderSuccess = lazyWithRetry(() => import("../pages/OrderSuccess"));
const TrackOrder = lazyWithRetry(() => import("../pages/TrackOrder"));
const Deals = lazyWithRetry(() => import("../pages/Deals"));
const BlogsReader = lazyWithRetry(() => import("../pages/BlogsReader"));
const ServicesCentre = lazyWithRetry(() => import("../pages/ServicesCentre"));
const ServiceRequestFlow = lazyWithRetry(() => import("../pages/ServiceRequestFlow"));
const ServiceRequestStatus = lazyWithRetry(() => import("../pages/ServiceRequestStatus"));
const ServiceRequestsAccount = lazyWithRetry(() => import("../pages/ServiceRequestsAccount"));
const AdminServiceCentre = lazyWithRetry(() => import("../pages/AdminServiceCentre"));
const ProductAdviceHub = lazyWithRetry(() => import("../pages/ProductAdviceHub"));
const SourcingTradeHub = lazyWithRetry(() => import("../pages/SourcingTradeHub"));
const AdminAdviceSourcing = lazyWithRetry(() => import("../pages/AdminAdviceSourcing"));
const SelfServiceHub = lazyWithRetry(() => import("../pages/SelfServiceHub"));
const CustomerProjectsHub = lazyWithRetry(() => import("../pages/CustomerProjectsHub"));
const AdminCareProjects = lazyWithRetry(() => import("../pages/AdminCareProjects"));
const PartnerPortalHub = lazyWithRetry(() => import("../pages/PartnerPortalHub"));
const AdminOperationsHub = lazyWithRetry(() => import("../pages/AdminOperationsHub"));
const VisitorLounge = lazyWithRetry(() => import("../pages/VisitorLounge"));
const NotFound = lazyWithRetry(() => import("../pages/NotFound"));

function RouteFallback() {
  return (
    <div
      className="flex-1 flex items-center justify-center min-h-[45vh] w-full"
      aria-busy="true"
      aria-label="Loading page"
    >
      <InnovistaLoader size="lg" />
    </div>
  );
}

function RequireAdminRoute({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const location = useLocation();
  if (!user || !isOperatorRole(user.role)) {
    return <Navigate to="/admin-login" replace />;
  }
  if (!isRouteAuthorizedForRole(location.pathname, user.role)) {
    return <Navigate to="/admin-home" replace />;
  }
  return <>{children}</>;
}

function RequireAuthRoute({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const location = useLocation();
  if (!user) {
    const returnTo = `${location.pathname}${location.search}`;
    return (
      <Navigate
        to={`/profile-login?redirect=${encodeURIComponent(returnTo)}`}
        replace
      />
    );
  }
  return <>{children}</>;
}

function RequirePortalAccessRoute({
  portal,
  children,
}: {
  portal: AccountPortalKind;
  children: ReactNode;
}) {
  const { isLoggedIn, user } = useAuth();
  if (!canAccessAccountPortal(portal, isLoggedIn, user?.role)) {
    return <Navigate to={`/visitor-lounge?choose=${portal}`} replace />;
  }
  return <>{children}</>;
}

function PreserveSearchRedirect({ to }: { to: string }) {
  const location = useLocation();
  return <Navigate to={`${to}${location.search}`} replace />;
}

function CategorySlugRedirect() {
  const { slug } = useParams<{ slug?: string }>();
  const location = useLocation();
  const target = slug ? `/categories/${encodeURIComponent(slug)}` : "/categories";
  return <Navigate to={`${target}${location.search}`} replace />;
}

function ProductSlugRedirect() {
  const { designId } = useParams<{ designId?: string }>();
  const location = useLocation();
  const target = designId ? `/products/${encodeURIComponent(designId)}` : "/shop";
  return <Navigate to={`${target}${location.search}`} replace />;
}

function LegacyProductDetailsRedirect() {
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  const id = params.get("id")?.trim();
  if (id) {
    params.delete("id");
    const rest = params.toString();
    return <Navigate to={`/products/${encodeURIComponent(id)}${rest ? `?${rest}` : ""}`} replace />;
  }
  return <Navigate to="/shop" replace />;
}

function LegacyDesignViweRedirect() {
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  const cat = params.get("category")?.trim();
  if (cat) {
    params.delete("category");
    const slug = cat.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
    const rest = params.toString();
    return <Navigate to={`/categories/${encodeURIComponent(slug)}${rest ? `?${rest}` : ""}`} replace />;
  }
  return <Navigate to={`/categories${location.search}`} replace />;
}

function MainContent() {
  const location = useLocation();
  const isAuthPage =
    location.pathname === "/profile-login" ||
    location.pathname === "/admin-login";
  const isAdminPortal = isAdminPortalPath(location.pathname);

  return (
    <div style={{ position: "relative", minHeight: "100vh", display: "flex", flexDirection: "column", width: "100%", overflowX: "clip" }}>
      {!isAdminPortal && <FurnishNavbar />}
      <main style={{ flex: 1, display: "flex", flexDirection: "column", width: "100%", minWidth: 0 }}>
        <MotionConfig reducedMotion="user">
          <motion.div
            key={location.pathname}
            initial={false}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            style={{ flex: 1, display: "flex", flexDirection: "column", width: "100%", minWidth: 0 }}
          >
            <Suspense fallback={<RouteFallback />}>
              <Routes location={location}>
                <Route path="/" element={<Home />} />
                <Route path="/about" element={<About />} />
                <Route path="/shop" element={<Shop />} />
                <Route path="/deals" element={<Deals />} />
                <Route path="/checkout" element={<Checkout />} />
                <Route path="/order-success/:orderId" element={<OrderSuccess />} />
                <Route path="/track-order" element={<TrackOrder />} />
                <Route path="/track-order/:orderId" element={<TrackOrder />} />
                <Route path="/categories" element={<Products />} />
                <Route path="/categories/:slug" element={<CategoryLanding />} />
                <Route path="/services" element={<ServicesCentre />} />
                <Route path="/services/my-requests" element={<RequireAuthRoute><ServiceRequestsAccount /></RequireAuthRoute>} />
                <Route path="/services/status" element={<ServiceRequestStatus />} />
                <Route path="/services/status/:id" element={<ServiceRequestStatus />} />
                <Route path="/services/requests/:id/edit" element={<ServiceRequestFlow />} />
                <Route path="/services/:slug" element={<ServiceRequestFlow />} />
                <Route path="/visitor-lounge" element={<VisitorLounge />} />
                <Route path="/visitor" element={<Navigate to="/visitor-lounge" replace />} />
                <Route path="/customers" element={<RequirePortalAccessRoute portal="client"><ProductAdviceHub /></RequirePortalAccessRoute>} />
                <Route path="/customers/:tab" element={<RequirePortalAccessRoute portal="client"><ProductAdviceHub /></RequirePortalAccessRoute>} />
                <Route path="/advice" element={<RequirePortalAccessRoute portal="client"><ProductAdviceHub /></RequirePortalAccessRoute>} />
                <Route path="/advice/:tab" element={<RequirePortalAccessRoute portal="client"><ProductAdviceHub /></RequirePortalAccessRoute>} />
                <Route path="/suppliers" element={<RequirePortalAccessRoute portal="supplier"><SourcingTradeHub /></RequirePortalAccessRoute>} />
                <Route path="/suppliers/:tab" element={<RequirePortalAccessRoute portal="supplier"><SourcingTradeHub /></RequirePortalAccessRoute>} />
                <Route path="/sourcing" element={<RequirePortalAccessRoute portal="supplier"><SourcingTradeHub /></RequirePortalAccessRoute>} />
                <Route path="/sourcing/:tab" element={<RequirePortalAccessRoute portal="supplier"><SourcingTradeHub /></RequirePortalAccessRoute>} />
                <Route path="/support" element={<SelfServiceHub />} />
                <Route path="/self-service" element={<SelfServiceHub />} />
                <Route path="/my-projects" element={<RequireAuthRoute><CustomerProjectsHub /></RequireAuthRoute>} />
                <Route path="/my-projects/:id" element={<RequireAuthRoute><CustomerProjectsHub /></RequireAuthRoute>} />
                <Route path="/partners" element={<PartnerPortalHub />} />
                <Route path="/partner-portal" element={<PartnerPortalHub />} />
                <Route path="/products" element={<PreserveSearchRedirect to="/categories" />} />
                <Route path="/products/categories" element={<PreserveSearchRedirect to="/categories" />} />
                <Route path="/products/cms" element={<RequireAdminRoute><ViewAllDesigns /></RequireAdminRoute>} />
                <Route path="/products/category/:slug" element={<CategorySlugRedirect />} />
                <Route path="/products/:designId" element={<ProductDetails />} />
                <Route path="/product/:designId" element={<ProductSlugRedirect />} />
                <Route path="/blogs" element={<BlogsReader mode="blogs" />} />
                <Route path="/blogs/:slug" element={<BlogsReader mode="blogs" />} />
                <Route path="/Blogs/:slug" element={<BlogsReader mode="blogs" />} />
                <Route path="/guides" element={<BlogsReader mode="guides" />} />
                <Route path="/guides/:slug" element={<BlogsReader mode="guides" />} />
                <Route path="/news" element={<BlogsReader mode="news" />} />
                <Route path="/news/:slug" element={<BlogsReader mode="news" />} />
                <Route path="/resources" element={<Resources />} />
                <Route path="/contact" element={<Contact />} />
                <Route path="/projects" element={<Projects />} />
                <Route path="/profile-login" element={<ProfileLogin />} />
                <Route path="/profile" element={<RequireAuthRoute><UserProfile /></RequireAuthRoute>} />
                <Route path="/admin-login" element={<AdminLogin />} />
                <Route path="/admin-home" element={<RequireAdminRoute><AdminHome /></RequireAdminRoute>} />
                <Route path="/AdminAccount" element={<RequireAdminRoute><AdminHome defaultMode="account" /></RequireAdminRoute>} />
                <Route path="/AdminSettings" element={<RequireAdminRoute><AdminHome defaultMode="settings" /></RequireAdminRoute>} />
                <Route path="/admin-register" element={<Navigate to="/admin-home?tab=register" replace />} />
                <Route path="/ManageAllAdmins" element={<Navigate to="/admin-home?tab=team" replace />} />
                <Route path="/DesignAdded" element={<RequireAdminRoute><DesignAdded /></RequireAdminRoute>} />
                <Route path="/ViewAllDesigns" element={<RequireAdminRoute><ViewAllDesigns /></RequireAdminRoute>} />
                <Route path="/ProductCategoriesAdmin" element={<RequireAdminRoute><ProductCategoriesAdmin /></RequireAdminRoute>} />
                <Route path="/PageAdsAdmin" element={<RequireAdminRoute><PageAdsAdmin /></RequireAdminRoute>} />
                <Route path="/PortalsAdmin" element={<RequireAdminRoute><PortalsAdmin /></RequireAdminRoute>} />
                <Route path="/CustomerManager" element={<RequireAdminRoute><CustomerManager /></RequireAdminRoute>} />
                <Route path="/CustomerVerify" element={<CustomerVerify />} />
                <Route path="/OrdermanageAdmin" element={<RequireAdminRoute><OrdermanageAdmin /></RequireAdminRoute>} />
                <Route path="/AdminFeedback" element={<RequireAdminRoute><AdminFeedback /></RequireAdminRoute>} />
                <Route path="/Notification" element={<RequireAdminRoute><Notification /></RequireAdminRoute>} />
                <Route path="/product-details" element={<LegacyProductDetailsRedirect />} />
                <Route path="/AddProjects" element={<RequireAdminRoute><AddProjects /></RequireAdminRoute>} />
                <Route path="/DesignViwe" element={<LegacyDesignViweRedirect />} />
                <Route path="/OrderCart" element={<OrderCart />} />
                <Route path="/milestones" element={<Milestones />} />
                <Route path="/request-quote" element={<RequestQuotePage />} />
                <Route path="/EditVisionMission" element={<RequireAdminRoute><EditVisionMission /></RequireAdminRoute>} />
                <Route path="/BlogsAdmin" element={<RequireAdminRoute><BlogsAdmin /></RequireAdminRoute>} />
                <Route path="/ChatbotAdmin" element={<RequireAdminRoute><ChatbotAdmin /></RequireAdminRoute>} />
                <Route path="/AdminApprovals" element={<RequireAdminRoute><AdminApprovals /></RequireAdminRoute>} />
                <Route path="/AdminGovernance" element={<RequireAdminRoute><AdminGovernance /></RequireAdminRoute>} />
                <Route path="/AdminVault" element={<RequireAdminRoute><AdminVault /></RequireAdminRoute>} />
                <Route path="/AdminPrivacy" element={<RequireAdminRoute><AdminPrivacy /></RequireAdminRoute>} />
                <Route path="/AdminInspection" element={<RequireAdminRoute><AdminInspection /></RequireAdminRoute>} />
                <Route path="/AdminCommerce" element={<RequireAdminRoute><AdminCommerce /></RequireAdminRoute>} />
                <Route path="/AdminFinance" element={<RequireAdminRoute><AdminFinancialControls /></RequireAdminRoute>} />
                <Route path="/AdminLifecycle" element={<RequireAdminRoute><AdminLifecycle /></RequireAdminRoute>} />
                <Route path="/AdminCrmComms" element={<RequireAdminRoute><AdminCrmComms /></RequireAdminRoute>} />
                <Route path="/AdminSecurity" element={<RequireAdminRoute><AdminSecurityAudit /></RequireAdminRoute>} />
                <Route path="/AdminEnterpriseOps" element={<RequireAdminRoute><AdminEnterpriseOps /></RequireAdminRoute>} />
                <Route path="/AdminEmails" element={<RequireAdminRoute><AdminEmails /></RequireAdminRoute>} />
                <Route path="/AdminServiceCentre" element={<RequireAdminRoute><AdminServiceCentre /></RequireAdminRoute>} />
                <Route path="/AdminAdviceSourcing" element={<RequireAdminRoute><AdminAdviceSourcing /></RequireAdminRoute>} />
                <Route path="/AdminCareProjects" element={<RequireAdminRoute><AdminCareProjects /></RequireAdminRoute>} />
                <Route path="/AdminOperations" element={<RequireAdminRoute><AdminOperationsHub /></RequireAdminRoute>} />
                <Route path="/AdminSeasonalEffects" element={<RequireAdminRoute><AdminSeasonalEffects /></RequireAdminRoute>} />
                <Route path="*" element={<NotFound />} />
              </Routes>
            </Suspense>
          </motion.div>
        </MotionConfig>
      </main>
      {!isAuthPage && !isAdminPortal && <FurnishFooter />}
      {!isAuthPage && !isAdminPortal && <FloatingChatbotWidget />}
      {!isAdminPortal && <SeasonalCanvasOverlay />}
      <FurnishCartDrawer />
      <FurnishWishlistDrawer />
      <BookingToastContainer />
    </div>
  );
}

function PageRoute() {
  useEffect(() => {
    Spin.setDefaultIndicator(<InnovistaSpinIndicator />);
  }, []);

  return (
    <ConfigProvider
      theme={{
        token: {
          colorPrimary: "#0e4b5d",
          colorLink: "#0891b2",
          borderRadius: 10,
          fontFamily: "'Plus Jakarta Sans', 'Inter', system-ui, sans-serif",
        },
      }}
    >
      <AntdApp>
        <AuthProvider>
          <FirebaseProvider>
            <SiteSettingsProvider>
              <SiteVisitSlotProvider>
                <FurnitureProvider>
                  <SeasonalEffectsProvider>
                    <Router>
                      <ScrollToTop />
                      <MainContent />
                    </Router>
                  </SeasonalEffectsProvider>
                </FurnitureProvider>
              </SiteVisitSlotProvider>
            </SiteSettingsProvider>
          </FirebaseProvider>
        </AuthProvider>
      </AntdApp>
    </ConfigProvider>
  );
}

export default PageRoute;
