import { Suspense, lazy, useEffect, type ReactNode } from "react";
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

const Products = lazy(() => import("../pages/Products"));
const Shop = lazy(() => import("../pages/Shop"));
const Projects = lazy(() => import("../pages/Projects"));
const About = lazy(() => import("../pages/About"));
const Resources = lazy(() => import("../pages/Resources"));
const Contact = lazy(() => import("../pages/Contact"));
const AdminLogin = lazy(() => import("../pages/Adminpages/AdminLogin"));
const AdminHome = lazy(() => import("../pages/Adminpages/AdminHome"));
const DesignAdded = lazy(() => import("../pages/DesignAdded"));
const ViewAllDesigns = lazy(() => import("../pages/ViewAllDesigns"));
const CustomerManager = lazy(() => import("../pages/CustomerManager"));
const CustomerVerify = lazy(() => import("../pages/CustomerVerify"));
const OrdermanageAdmin = lazy(() => import("../pages/Adminpages/OrdermanageAdmin"));
const AdminFeedback = lazy(() => import("../pages/Adminpages/AdminFeedback"));
const Notification = lazy(() => import("../pages/Adminpages/Notification"));
const ProductDetails = lazy(() => import("../pages/ProductDetails"));
const AddProjects = lazy(() => import("../pages/Adminpages/AddProjects"));
const CategoryLanding = lazy(() => import("../pages/CategoryLanding"));
const ProductCategoriesAdmin = lazy(() => import("../pages/Adminpages/ProductCategoriesAdmin"));
const PageAdsAdmin = lazy(() => import("../pages/Adminpages/PageAdsAdmin"));
const PortalsAdmin = lazy(() => import("../pages/Adminpages/PortalsAdmin"));
const OrderCart = lazy(() => import("../pages/OrderCart"));
const Milestones = lazy(() => import("../pages/Milestones"));
const RequestQuotePage = lazy(() => import("../pages/RequestQuotePage"));
const EditVisionMission = lazy(() => import("../pages/Adminpages/EditVisionMission"));
const BlogsAdmin = lazy(() => import("../pages/Adminpages/BlogsAdmin"));
const ProfileLogin = lazy(() => import("../pages/ProfileLogin"));
const UserProfile = lazy(() => import("../pages/UserProfile"));
const ChatbotAdmin = lazy(() => import("../pages/Adminpages/ChatbotAdmin"));
const AdminSecurityAudit = lazy(() => import("../pages/Adminpages/AdminSecurityAudit"));
const AdminApprovals = lazy(() => import("../pages/Adminpages/AdminApprovals"));
const AdminGovernance = lazy(() => import("../pages/Adminpages/AdminGovernance"));
const AdminVault = lazy(() => import("../pages/Adminpages/AdminVault"));
const AdminPrivacy = lazy(() => import("../pages/Adminpages/AdminPrivacy"));
const AdminInspection = lazy(() => import("../pages/Adminpages/AdminInspection"));
const AdminCommerce = lazy(() => import("../pages/Adminpages/AdminCommerce"));
const AdminFinancialControls = lazy(() => import("../pages/Adminpages/AdminFinancialControls"));
const AdminLifecycle = lazy(() => import("../pages/Adminpages/AdminLifecycle"));
const AdminCrmComms = lazy(() => import("../pages/Adminpages/AdminCrmComms"));
const AdminEnterpriseOps = lazy(() => import("../pages/Adminpages/AdminEnterpriseOps"));
const AdminEmails = lazy(() => import("../pages/Adminpages/AdminEmails"));
const AdminSeasonalEffects = lazy(() => import("../pages/Adminpages/AdminSeasonalEffects"));
const Checkout = lazy(() => import("../pages/Checkout"));
const OrderSuccess = lazy(() => import("../pages/OrderSuccess"));
const TrackOrder = lazy(() => import("../pages/TrackOrder"));
const Deals = lazy(() => import("../pages/Deals"));
const BlogsReader = lazy(() => import("../pages/BlogsReader"));
const ServicesCentre = lazy(() => import("../pages/ServicesCentre"));
const ServiceRequestFlow = lazy(() => import("../pages/ServiceRequestFlow"));
const ServiceRequestStatus = lazy(() => import("../pages/ServiceRequestStatus"));
const ServiceRequestsAccount = lazy(() => import("../pages/ServiceRequestsAccount"));
const AdminServiceCentre = lazy(() => import("../pages/AdminServiceCentre"));
const ProductAdviceHub = lazy(() => import("../pages/ProductAdviceHub"));
const SourcingTradeHub = lazy(() => import("../pages/SourcingTradeHub"));
const AdminAdviceSourcing = lazy(() => import("../pages/AdminAdviceSourcing"));
const SelfServiceHub = lazy(() => import("../pages/SelfServiceHub"));
const CustomerProjectsHub = lazy(() => import("../pages/CustomerProjectsHub"));
const AdminCareProjects = lazy(() => import("../pages/AdminCareProjects"));
const PartnerPortalHub = lazy(() => import("../pages/PartnerPortalHub"));
const AdminOperationsHub = lazy(() => import("../pages/AdminOperationsHub"));
const NotFound = lazy(() => import("../pages/NotFound"));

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
  if (!user || !isOperatorRole(user.role)) {
    return <Navigate to="/admin-login" replace />;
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
                <Route path="/advice" element={<ProductAdviceHub />} />
                <Route path="/advice/:tab" element={<ProductAdviceHub />} />
                <Route path="/sourcing" element={<SourcingTradeHub />} />
                <Route path="/sourcing/:tab" element={<SourcingTradeHub />} />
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
