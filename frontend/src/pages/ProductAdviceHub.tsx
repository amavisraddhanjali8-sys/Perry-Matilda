import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Bell,
  Box,
  Building2,
  Calculator,
  Calendar,
  CheckCircle2,
  Compass,
  FileCode2,
  FileDown,
  FileText,
  Heart,
  Layers,
  LayoutGrid,
  MapPin,
  MessageSquareWarning,
  PackageCheck,
  Palette,
  Quote,
  Scale,
  Search,
  SlidersHorizontal,
  Sparkles,
  Star,
  Upload,
  Video,
  Wrench,
  X,
  type LucideIcon,
} from "lucide-react";
import PageMetadata from "../components/PageMetadata";
import RoomPlan3DPreview from "../components/advice/RoomPlan3DPreview";
import CompatibilityCheckerPanel from "../components/advice/CompatibilityCheckerPanel";
import BundleConfigPanel from "../components/advice/BundleConfigPanel";
import { AvailabilityBadge, SourceTimingMeta } from "../components/advice/WorkflowBadges";
import HubFeatureCard from "../components/ui/HubFeatureCard";
import CustomerComplaintsPanel from "../components/customers/CustomerComplaintsPanel";
import CustomerReviewsPanel from "../components/customers/CustomerReviewsPanel";
import MajorProjectsShowcasePanel from "../components/customers/MajorProjectsShowcasePanel";
import CustomerTestimonialsPanel from "../components/customers/CustomerTestimonialsPanel";
import {
  CUSTOMER_HUB_CARDS,
  CUSTOMER_HUB_FILTERS,
  searchHubCards,
  type CustomerCardCategory,
} from "../../../shared/hubCardConfig";
import { useAuth } from "../Context/AuthContext";
import { useFurniture } from "../Context/useFurniture";
import {
  approveRoomPlanVersion,
  createAdviceRequest,
  createSampleReservation,
  createStudioVisit,
  fetchBudgetPackages,
  fetchCatalogDocuments,
  fetchCompatibilityChecks,
  fetchLiveCatalog,
  fetchMyAdviceRequests,
  fetchMySamples,
  fetchMyStudioVisits,
  fetchRoomPlans,
  fetchSavedComparisons,
  fetchSavedConfigurations,
  fetchStockCheck,
  saveProductComparison,
  saveRoomPlanVersion,
  uploadAdviceRoomPhoto,
  type CatalogDocumentEntry,
  type StockCheckResponse,
} from "../lib/adviceSourcingApi";
import {
  CAD_BIM_FORMATS,
  isSafeReferenceUrl,
  type BudgetPackageOption,
  type CatalogSummaryItem,
  type CompatibilityCheckRecord,
  type MaterialSampleReservationRecord,
  type ProductAdviceRequestRecord,
  type ProductComparisonRecord,
  type ProductConfigurationRecord,
  type RoomPlanVersionRecord,
  type StudioVisitPurpose,
  type StudioVisitRequestRecord,
} from "../../../shared/adviceSourcingHelpers";

const TABS = [
  { key: "complaints", label: "Complaints & Care", icon: MessageSquareWarning },
  { key: "reviews", label: "Customer Reviews", icon: Star },
  { key: "major-projects", label: "Major Projects", icon: Building2 },
  { key: "testimonials", label: "Testimonials", icon: Quote },
  { key: "consultation", label: "Remote consult", icon: Compass },
  { key: "compare", label: "Compare finishes", icon: Scale },
  { key: "samples", label: "Sample loan", icon: Palette },
  { key: "styling", label: "Room styling", icon: Sparkles },
  { key: "budget", label: "3-option budget", icon: Layers },
  { key: "cad", label: "CAD / BIM", icon: FileCode2 },
  { key: "room-plan", label: "3D room plan", icon: Box },
  { key: "compatibility", label: "Compatibility", icon: Wrench },
  { key: "configure", label: "Config & fit", icon: SlidersHorizontal },
  { key: "documents", label: "Specs & certs", icon: FileText },
  { key: "stock", label: "Stock check", icon: PackageCheck },
  { key: "studio", label: "Studio visit", icon: Calendar },
] as const;

const CUSTOMER_CARD_ICON_MAP: Record<string, LucideIcon> = {
  MessageSquareWarning,
  Star,
  Building2,
  Quote,
  Video,
  Palette,
  Sparkles,
  LayoutGrid,
  Layers,
  Box,
  Calculator,
  FileCode2,
  Compass,
  FileDown,
  Bell,
  MapPin,
};

type TabKey = (typeof TABS)[number]["key"];

export default function ProductAdviceHub() {
  const { tab } = useParams<{ tab?: string }>();
  const navigate = useNavigate();
  const { isLoggedIn, user } = useAuth();
  const { wishlist, setIsWishlistOpen, formatPrice } = useFurniture();

  const hasSelectedTab = Boolean(tab && TABS.some((t) => t.key === tab));
  const activeTab: TabKey = hasSelectedTab ? (tab as TabKey) : "complaints";
  const [categoryFilter, setCategoryFilter] = useState<"all" | CustomerCardCategory>("all");
  const [cardSearch, setCardSearch] = useState("");
  const visibleCards = searchHubCards(CUSTOMER_HUB_CARDS, categoryFilter, cardSearch);
  const activeCardSpec =
    CUSTOMER_HUB_CARDS.find((c) => c.key === activeTab) || CUSTOMER_HUB_CARDS[0];

  const handleSelectCustomerCard = (key: string) => {
    setNotice("");
    setErrorMsg("");
    navigate(`/customers/${key}`);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleCardSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (visibleCards.length > 0) {
      handleSelectCustomerCard(visibleCards[0].key);
    }
  };

  const [catalog, setCatalog] = useState<CatalogSummaryItem[]>([]);
  const [myAdvice, setMyAdvice] = useState<ProductAdviceRequestRecord[]>([]);
  const [savedComparisons, setSavedComparisons] = useState<ProductComparisonRecord[]>([]);
  const [savedConfigs, setSavedConfigs] = useState<ProductConfigurationRecord[]>([]);
  const [mySamples, setMySamples] = useState<MaterialSampleReservationRecord[]>([]);
  const [roomPlans, setRoomPlans] = useState<RoomPlanVersionRecord[]>([]);
  const [compatHistory, setCompatHistory] = useState<CompatibilityCheckRecord[]>([]);
  const [studioVisits, setStudioVisits] = useState<StudioVisitRequestRecord[]>([]);
  const [docs, setDocs] = useState<CatalogDocumentEntry[]>([]);
  const [stockData, setStockData] = useState<StockCheckResponse | null>(null);
  const [budgetPackages, setBudgetPackages] = useState<BudgetPackageOption[]>([]);

  const [notice, setNotice] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [busy, setBusy] = useState(false);

  // Consultation form state
  const [consultTitle, setConsultTitle] = useState("Living Room Refresh Advice");
  const [consultRoom, setConsultRoom] = useState("Living room");
  const [consultStyle, setConsultStyle] = useState("Warm contemporary");
  const [consultBudget, setConsultBudget] = useState("3500");
  const [consultCurrency, setConsultCurrency] = useState("USD");
  const [consultPhotoUrl, setConsultPhotoUrl] = useState("");
  const [consultNotes, setConsultNotes] = useState("");
  const [consultName, setConsultName] = useState(user?.name || "");
  const [consultEmail, setConsultEmail] = useState(user?.email || "");

  // Compare state
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareTitle, setCompareTitle] = useState("Material & finish comparison");

  // Sample reservation state
  const [sampleIds, setSampleIds] = useState<string[]>([]);
  const [sampleAddress, setSampleAddress] = useState("");
  const [sampleReturnDate, setSampleReturnDate] = useState(() => {
    const d = new Date(Date.now() + 14 * 86400_000);
    return d.toISOString().slice(0, 10);
  });
  const [sampleNotes, setSampleNotes] = useState("");

  // Room styling board state
  const [stylingIds, setStylingIds] = useState<string[]>([]);
  const [stylingTitle, setStylingTitle] = useState("Shoppable room board");

  // Budget package form
  const [pkgBudget, setPkgBudget] = useState("4500");
  const [pkgCategory, setPkgCategory] = useState("");

  // CAD/BIM form
  const [cadModel, setCadModel] = useState("");
  const [cadFormat, setCadFormat] = useState<string>("DWG");
  const [cadRevision, setCadRevision] = useState("Rev A");
  const [cadUse, setCadUse] = useState("Design Concept");
  const [cadNotes, setCadNotes] = useState("");

  // Studio visit form
  const [visitPurpose, setVisitPurpose] = useState<StudioVisitPurpose>("SAMPLE_LIBRARY");
  const [visitDate, setVisitDate] = useState(() => {
    const d = new Date(Date.now() + 3 * 86400_000);
    return d.toISOString().slice(0, 10);
  });
  const [visitWindow, setVisitWindow] = useState("10:00 AM – 11:30 AM");
  const [visitSamples, setVisitSamples] = useState("");
  const [visitNotes, setVisitNotes] = useState("");

  // Search filters
  const [docSearch, setDocSearch] = useState("");
  const [stockSearch, setStockSearch] = useState("");

  useEffect(() => {
    fetchLiveCatalog()
      .then((list) => {
        setCatalog(list);
        if (list.length >= 2) {
          setCompareIds((prev) => (prev.length ? prev : [list[0].id, list[1].id]));
          setCadModel((prev) => prev || list[0].name);
        }
      })
      .catch(() => null);
  }, []);

  useEffect(() => {
    if (!isLoggedIn) return;
    Promise.all([
      fetchMyAdviceRequests().catch(() => []),
      fetchSavedComparisons().catch(() => []),
      fetchSavedConfigurations().catch(() => []),
      fetchMySamples().catch(() => []),
      fetchRoomPlans().catch(() => []),
      fetchCompatibilityChecks().catch(() => []),
      fetchMyStudioVisits().catch(() => []),
    ]).then(([adv, cmp, cfg, smp, pln, fit, vis]) => {
      setMyAdvice(adv);
      setSavedComparisons(cmp);
      setSavedConfigs(cfg);
      setMySamples(smp);
      setRoomPlans(pln);
      setCompatHistory(fit);
      setStudioVisits(vis);
    });
  }, [isLoggedIn]);

  useEffect(() => {
    if (activeTab === "documents") {
      fetchCatalogDocuments(docSearch).then(setDocs).catch(() => null);
    } else if (activeTab === "stock") {
      fetchStockCheck(stockSearch).then(setStockData).catch(() => null);
    } else if (activeTab === "budget" && budgetPackages.length === 0) {
      fetchBudgetPackages({ budget: Number(pkgBudget) || 4500, currency: "USD" })
        .then(setBudgetPackages)
        .catch(() => null);
    }
  }, [activeTab, docSearch, stockSearch, pkgBudget, budgetPackages.length]);

  const showSuccess = (msg: string) => {
    setErrorMsg("");
    setNotice(msg);
  };
  const showError = (err: unknown) => {
    setNotice("");
    setErrorMsg(err instanceof Error ? err.message : "Something went wrong. Please try again.");
  };

  const handlePhotoUpload = async (file: File | null) => {
    if (!file) return;
    setBusy(true);
    try {
      const url = await uploadAdviceRoomPhoto(file);
      setConsultPhotoUrl(url);
      showSuccess("Room photo attached safely.");
    } catch (err) {
      showError(err);
    } finally {
      setBusy(false);
    }
  };

  const submitConsultation = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const created = await createAdviceRequest({
        workflowType: "REMOTE_CONSULTATION",
        title: consultTitle,
        contactName: consultName || user?.name || "Customer",
        contactEmail: consultEmail || user?.email || "",
        budgetAmount: Number(consultBudget) || null,
        currency: consultCurrency,
        preferredStyle: consultStyle,
        roomType: consultRoom,
        photoUrl: consultPhotoUrl,
        notes: consultNotes,
      });
      setMyAdvice((prev) => [created, ...prev]);
      showSuccess(`Consultation request saved (${created.referenceCode}). Next: ${created.nextAction}`);
    } catch (err) {
      showError(err);
    } finally {
      setBusy(false);
    }
  };

  const submitComparison = async (e: FormEvent) => {
    e.preventDefault();
    if (compareIds.length < 2) {
      showError(new Error("Select at least 2 catalog items to compare."));
      return;
    }
    setBusy(true);
    try {
      const saved = await saveProductComparison({
        title: compareTitle,
        comparisonType: "MATERIAL_FINISH",
        productIds: compareIds.slice(0, 4),
      });
      setSavedComparisons((prev) => [saved, ...prev]);
      showSuccess(`Comparison saved (${saved.referenceCode}).`);
    } catch (err) {
      showError(err);
    } finally {
      setBusy(false);
    }
  };

  const submitSamples = async (e: FormEvent) => {
    e.preventDefault();
    const chosen = catalog.filter((c) => sampleIds.includes(c.id));
    if (chosen.length === 0) {
      showError(new Error("Pick at least one swatch/item to reserve."));
      return;
    }
    setBusy(true);
    try {
      const created = await createSampleReservation({
        contactName: consultName || user?.name || "Customer",
        contactEmail: consultEmail || user?.email || "customer@example.com",
        deliveryAddress: sampleAddress,
        returnDate: sampleReturnDate,
        items: chosen.map((c) => ({
          productId: c.id,
          sku: c.sku,
          label: c.name,
          finish: c.finishes[0] || "Standard",
          quantity: 1,
        })),
        notes: sampleNotes,
      });
      setMySamples((prev) => [created, ...prev]);
      showSuccess(`Sample reservation submitted (${created.reservationRef}). Return due ${created.returnDate}.`);
    } catch (err) {
      showError(err);
    } finally {
      setBusy(false);
    }
  };

  const submitStylingBoard = async () => {
    if (stylingIds.length === 0) {
      showError(new Error("Select at least one product for your styling board."));
      return;
    }
    setBusy(true);
    try {
      const picked = catalog.filter((c) => stylingIds.includes(c.id));
      const created = await createAdviceRequest({
        workflowType: "ROOM_STYLING",
        title: stylingTitle,
        contactName: consultName || user?.name || "Customer",
        contactEmail: consultEmail || user?.email || "",
        roomType: consultRoom,
        preferredStyle: consultStyle,
        payload: {
          selectedItems: picked.map((p) => ({
            productId: p.id,
            sku: p.sku,
            name: p.name,
            priceUsd: p.priceUsd,
          })),
        },
      });
      setMyAdvice((prev) => [created, ...prev]);
      showSuccess(`Shoppable styling board saved (${created.referenceCode}).`);
    } catch (err) {
      showError(err);
    } finally {
      setBusy(false);
    }
  };

  const loadBudgetOptions = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const list = await fetchBudgetPackages({
        budget: Number(pkgBudget) || undefined,
        currency: "USD",
        category: pkgCategory || undefined,
      });
      setBudgetPackages(list);
      showSuccess("Updated 3-option budget packages from current catalog pricing.");
    } catch (err) {
      showError(err);
    } finally {
      setBusy(false);
    }
  };

  const submitCadRequest = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const created = await createAdviceRequest({
        workflowType: "CAD_BIM_SPEC",
        title: `CAD/BIM: ${cadModel} (${cadFormat})`,
        contactName: consultName || user?.name || "Customer",
        contactEmail: consultEmail || user?.email || "",
        notes: cadNotes,
        payload: { model: cadModel, format: cadFormat, revision: cadRevision, intendedUse: cadUse },
      });
      setMyAdvice((prev) => [created, ...prev]);
      showSuccess(`CAD/BIM request logged (${created.referenceCode}).`);
    } catch (err) {
      showError(err);
    } finally {
      setBusy(false);
    }
  };

  const submitStudioVisit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const created = await createStudioVisit({
        purpose: visitPurpose,
        preferredDate: visitDate,
        timeWindow: visitWindow,
        contactName: consultName || user?.name || "Customer",
        contactEmail: consultEmail || user?.email || "customer@example.com",
        requestedSamples: visitSamples
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        notes: visitNotes,
      });
      setStudioVisits((prev) => [created, ...prev]);
      showSuccess(`Studio visit requested (${created.visitRef}) for ${created.preferredDate}.`);
    } catch (err) {
      showError(err);
    } finally {
      setBusy(false);
    }
  };

  const toggleInList = (list: string[], id: string, max = 8) =>
    list.includes(id) ? list.filter((x) => x !== id) : list.length >= max ? list : [...list, id];

  const comparedItems = catalog.filter((c) => compareIds.includes(c.id));
  const stylingItems = catalog.filter((c) => stylingIds.includes(c.id));
  const stylingSubtotal = stylingItems.reduce((sum, i) => sum + (i.priceUsd || 0), 0);

  return (
    <div className="min-h-screen bg-[#f8f9fa] text-neutral-950">
      <PageMetadata
        title="Customers Hub — Care, Reviews, Major Projects & Design Advice | Perry Matilda"
        description="Log customer complaints with encrypted evidence, publish verified reviews, explore major client projects & testimonials, and use interactive furniture planning tools."
      />

      <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 pt-6 pb-12 space-y-6">
        {!hasSelectedTab ? (
          <>
            {/* Top Filter + Direct Card Search Bar */}
            <section
              aria-label="Customer categories and search"
              className="flex flex-col lg:flex-row lg:items-center justify-between gap-3"
            >
              <div
                className="flex flex-wrap items-center gap-1.5"
                role="tablist"
                aria-label="Filter customer tools"
              >
                {CUSTOMER_HUB_FILTERS.map((f) => {
                  const active = categoryFilter === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setCategoryFilter(f.id)}
                      className={`px-4 py-2 rounded-none text-[11px] font-extrabold uppercase tracking-[0.12em] transition-colors cursor-pointer whitespace-nowrap shrink-0 border ${
                        active
                          ? "bg-neutral-950 text-white border-neutral-950"
                          : "bg-white text-neutral-700 border-neutral-300 hover:border-neutral-950 hover:text-neutral-950"
                      }`}
                    >
                      {f.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <form
                  onSubmit={handleCardSearchSubmit}
                  className="relative flex-1 sm:flex-initial sm:w-64"
                >
                  <Search
                    className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={cardSearch}
                    onChange={(e) => setCardSearch(e.target.value)}
                    placeholder="Find a card..."
                    aria-label="Search customer cards"
                    className="w-full h-9 pl-9 pr-8 rounded-none bg-white border border-neutral-300 focus:border-neutral-950 focus:outline-none text-xs font-medium text-neutral-900 placeholder-neutral-400"
                  />
                  {cardSearch && (
                    <button
                      type="button"
                      onClick={() => setCardSearch("")}
                      aria-label="Clear card search"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-700 p-0.5 cursor-pointer bg-transparent border-0"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </form>

                <button
                  type="button"
                  onClick={() => setIsWishlistOpen(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-none bg-white hover:bg-neutral-950 border border-neutral-900 text-neutral-950 hover:text-white text-[11px] font-extrabold uppercase tracking-[0.12em] cursor-pointer whitespace-nowrap shrink-0 transition-colors"
                >
                  <Heart className="w-3.5 h-3.5" />
                  WISHLIST ({wishlist.length})
                </button>
                <Link
                  to="/services"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-none !bg-neutral-950 hover:!bg-[#0e4b5d] border border-neutral-950 hover:border-[#0e4b5d] !text-white text-[11px] font-extrabold uppercase tracking-[0.12em] no-underline whitespace-nowrap shrink-0 transition-colors"
                >
                  <Calendar className="w-3.5 h-3.5" />
                  SERVICES
                </Link>
              </div>
            </section>

            {/* Glossy 3D Live-Effect Card Grid (cards open their own page) */}
            {visibleCards.length === 0 ? (
              <div className="rounded-none bg-white border border-neutral-200 py-14 px-6 text-center space-y-3">
                <p className="m-0 text-sm font-bold text-neutral-700">No matching cards</p>
                <button
                  type="button"
                  onClick={() => {
                    setCardSearch("");
                    setCategoryFilter("all");
                  }}
                  className="px-5 py-2.5 rounded-none bg-neutral-950 hover:bg-[#0e4b5d] text-white text-[11px] font-extrabold uppercase tracking-[0.14em] cursor-pointer border-0 transition-colors"
                >
                  SHOW ALL
                </button>
              </div>
            ) : (
              <section
                aria-label="Customer hub cards"
                className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5"
              >
                {visibleCards.map((card) => {
                  const CardIcon = CUSTOMER_CARD_ICON_MAP[card.iconName] || Compass;
                  return (
                    <HubFeatureCard
                      key={card.key}
                      line1={card.line1}
                      line2={card.line2}
                      cta={card.cta}
                      palette={card.palette}
                      effect={card.effect}
                      icon={CardIcon}
                      onClick={() => handleSelectCustomerCard(card.key)}
                    />
                  );
                })}
              </section>
            )}
          </>
        ) : (
          /* Dedicated Form / Tool Page for Selected Card */
          <div id="customer-workspace" className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-200 pb-4">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => navigate("/customers")}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-none bg-white border border-neutral-900 hover:bg-neutral-950 text-[11px] font-extrabold uppercase tracking-[0.12em] text-neutral-950 hover:text-white cursor-pointer whitespace-nowrap shrink-0 transition-colors"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  CUSTOMERS
                </button>
                <h1 className="m-0 text-lg sm:text-2xl font-extrabold uppercase tracking-[0.04em] text-neutral-950 truncate">
                  {activeCardSpec.line1} {activeCardSpec.line2}
                </h1>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsWishlistOpen(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-none bg-white hover:bg-neutral-950 border border-neutral-900 text-neutral-950 hover:text-white text-[11px] font-extrabold uppercase tracking-[0.12em] cursor-pointer whitespace-nowrap shrink-0 transition-colors"
                >
                  <Heart className="w-3.5 h-3.5" />
                  WISHLIST ({wishlist.length})
                </button>
              </div>
            </div>

        {notice && (
          <div role="status" className="p-3.5 rounded-none bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{notice}</span>
          </div>
        )}
        {errorMsg && (
          <div role="alert" className="p-3.5 rounded-none bg-rose-50 border border-rose-200 text-rose-800 text-sm">
            {errorMsg}
          </div>
        )}

        {/* Flagship Customer Experience Panels */}
        {activeTab === "complaints" && <CustomerComplaintsPanel />}
        {activeTab === "reviews" && <CustomerReviewsPanel />}
        {activeTab === "major-projects" && <MajorProjectsShowcasePanel />}
        {activeTab === "testimonials" && (
          <CustomerTestimonialsPanel onWriteReview={() => navigate("/customers/reviews")} />
        )}

        {/* 1. Remote Consultation */}
        {activeTab === "consultation" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <form onSubmit={submitConsultation} className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
              <h2 className="text-base font-bold text-slate-900 m-0">Remote consultation</h2>
              <p className="text-xs text-slate-500 m-0">Share a room photo, target budget, and preferred style for tailored recommendations.</p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700">Project title</span>
                  <input required type="text" value={consultTitle} onChange={(e) => setConsultTitle(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700">Room type</span>
                  <input type="text" value={consultRoom} onChange={(e) => setConsultRoom(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700">Preferred style</span>
                  <input type="text" value={consultStyle} onChange={(e) => setConsultStyle(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <label className="col-span-2 block space-y-1">
                    <span className="text-xs font-semibold text-slate-700">Budget</span>
                    <input type="number" min={0} value={consultBudget} onChange={(e) => setConsultBudget(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-slate-700">Currency</span>
                    <select value={consultCurrency} onChange={(e) => setConsultCurrency(e.target.value)} className="w-full px-2 py-2 rounded-xl border border-slate-300 text-sm bg-white">
                      <option>USD</option><option>LKR</option><option>EUR</option><option>GBP</option>
                    </select>
                  </label>
                </div>
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700">Your name</span>
                  <input required type="text" value={consultName} onChange={(e) => setConsultName(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700">Email</span>
                  <input required type="email" value={consultEmail} onChange={(e) => setConsultEmail(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
                </label>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50 border border-dashed border-slate-300 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="text-xs text-slate-600">
                  <div className="font-semibold text-slate-800">Room photo (optional, max 5 MB)</div>
                  {consultPhotoUrl ? (
                    <span className="text-emerald-700 font-medium">Attached: {consultPhotoUrl}</span>
                  ) : (
                    <span>Upload JPG, PNG, or WEBP to help advisors check scale and lighting.</span>
                  )}
                </div>
                <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-300 text-xs font-semibold text-slate-800 cursor-pointer hover:bg-slate-50 shrink-0">
                  <Upload className="w-3.5 h-3.5" />
                  Upload photo
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={(e) => handlePhotoUpload(e.target.files?.[0] || null)}
                  />
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-700">Goals & notes</span>
                <textarea rows={3} value={consultNotes} onChange={(e) => setConsultNotes(e.target.value)} placeholder="Tell us about natural light, seating count, doorway limits..." className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
              </label>

              <button type="submit" disabled={busy} className="px-5 py-2.5 rounded-xl bg-[#0e4b5d] hover:bg-[#09323e] disabled:opacity-60 text-white text-sm font-bold cursor-pointer">
                {busy ? "Submitting..." : "Submit consultation request"}
              </button>
            </form>

            <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-900 m-0">Your advice history</h3>
              {myAdvice.length === 0 ? (
                <p className="text-xs text-slate-500 m-0">
                  {isLoggedIn ? "No advice requests submitted yet." : "Sign in to view your saved advice history."}
                </p>
              ) : (
                <div className="space-y-2.5">
                  {myAdvice.slice(0, 6).map((item) => (
                    <div key={item.id} className="p-3 rounded-xl border border-slate-200 space-y-1 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-bold text-[#0e4b5d]">{item.referenceCode}</span>
                        <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-semibold">{item.status}</span>
                      </div>
                      <div className="font-semibold text-slate-900">{item.title}</div>
                      <div className="text-slate-500">Next: {item.nextAction}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* 2. Material & Finish Comparison */}
        {activeTab === "compare" && (
          <div className="space-y-6">
            <form onSubmit={submitComparison} className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-slate-900 m-0">Material & finish comparison</h2>
                  <p className="text-xs text-slate-500 m-0">Pick 2 to 4 catalog products to compare finish, materials, price source, and lead time.</p>
                </div>
                <div className="flex items-center gap-2">
                  <input type="text" value={compareTitle} onChange={(e) => setCompareTitle(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-300 text-xs" placeholder="Comparison name" />
                  <button type="submit" disabled={busy || compareIds.length < 2} className="px-4 py-2 rounded-xl bg-[#0e4b5d] text-white text-xs font-bold cursor-pointer disabled:opacity-50">
                    Save comparison
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {catalog.slice(0, 12).map((item) => {
                  const selected = compareIds.includes(item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setCompareIds((prev) => toggleInList(prev, item.id, 4))}
                      className={`px-3 py-1.5 rounded-full text-xs font-semibold border cursor-pointer ${
                        selected
                          ? "bg-[#0e4b5d] text-white border-[#0e4b5d]"
                          : "bg-slate-50 text-slate-700 border-slate-200"
                      }`}
                    >
                      {item.name}
                    </button>
                  );
                })}
              </div>

              {comparedItems.length >= 2 && (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 text-left text-slate-500">
                        <th className="py-2 pr-4 font-semibold">Field</th>
                        {comparedItems.map((c) => (
                          <th key={c.id} className="py-2 px-3 font-bold text-slate-900 min-w-[180px]">{c.name}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      <tr><td className="py-2 pr-4 font-semibold text-slate-600">SKU</td>{comparedItems.map((c) => <td key={c.id} className="py-2 px-3 font-mono">{c.sku}</td>)}</tr>
                      <tr><td className="py-2 pr-4 font-semibold text-slate-600">Materials</td>{comparedItems.map((c) => <td key={c.id} className="py-2 px-3">{c.materials.join(", ")}</td>)}</tr>
                      <tr><td className="py-2 pr-4 font-semibold text-slate-600">Finishes</td>{comparedItems.map((c) => <td key={c.id} className="py-2 px-3">{c.finishes.join(", ")}</td>)}</tr>
                      <tr><td className="py-2 pr-4 font-semibold text-slate-600">Price</td>{comparedItems.map((c) => <td key={c.id} className="py-2 px-3 font-bold text-[#0e4b5d]">{c.priceDisplay}</td>)}</tr>
                      <tr><td className="py-2 pr-4 font-semibold text-slate-600">Availability</td>{comparedItems.map((c) => <td key={c.id} className="py-2 px-3"><AvailabilityBadge code={c.availabilityCode} label={c.availabilityLabel} /></td>)}</tr>
                      <tr><td className="py-2 pr-4 font-semibold text-slate-600">Source</td>{comparedItems.map((c) => <td key={c.id} className="py-2 px-3 text-slate-500">{c.sourceLabel}</td>)}</tr>
                      <tr><td className="py-2 pr-4 font-semibold text-slate-600">Timing</td>{comparedItems.map((c) => <td key={c.id} className="py-2 px-3 text-slate-500">{c.timingLabel}</td>)}</tr>
                    </tbody>
                  </table>
                </div>
              )}
            </form>

            {savedComparisons.length > 0 && (
              <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2.5">
                <h3 className="text-sm font-bold text-slate-900 m-0">Saved comparisons</h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {savedComparisons.map((cmp) => (
                    <div key={cmp.id} className="p-3.5 rounded-xl border border-slate-200 text-xs space-y-1">
                      <div className="font-mono font-bold text-[#0e4b5d]">{cmp.referenceCode}</div>
                      <div className="font-semibold text-slate-900">{cmp.title}</div>
                      <div className="text-slate-500">{cmp.items.length} items compared</div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* 3. Material Sample Reservation */}
        {activeTab === "samples" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <form onSubmit={submitSamples} className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
              <h2 className="text-base font-bold text-slate-900 m-0">Material sample reservation</h2>
              <p className="text-xs text-slate-500 m-0">Select swatches to borrow, add your delivery address, and choose your target return date.</p>

              <div className="flex flex-wrap gap-2">
                {catalog.slice(0, 12).map((c) => {
                  const selected = sampleIds.includes(c.id);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setSampleIds((prev) => toggleInList(prev, c.id, 8))}
                      className={`px-3 py-1.5 rounded-full text-xs font-semibold border cursor-pointer ${
                        selected ? "bg-[#0e4b5d] text-white border-[#0e4b5d]" : "bg-slate-50 text-slate-700 border-slate-200"
                      }`}
                    >
                      {c.name}
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700">Contact name</span>
                  <input required type="text" value={consultName} onChange={(e) => setConsultName(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700">Email</span>
                  <input required type="email" value={consultEmail} onChange={(e) => setConsultEmail(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
                </label>
                <label className="sm:col-span-2 block space-y-1">
                  <span className="text-xs font-semibold text-slate-700">Delivery address</span>
                  <input required type="text" value={sampleAddress} onChange={(e) => setSampleAddress(e.target.value)} placeholder="Street address, city, postal code" className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700">Target return date</span>
                  <input required type="date" value={sampleReturnDate} onChange={(e) => setSampleReturnDate(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700">Notes</span>
                  <input type="text" value={sampleNotes} onChange={(e) => setSampleNotes(e.target.value)} placeholder="Optional delivery instruction" className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
                </label>
              </div>

              <button type="submit" disabled={busy} className="px-5 py-2.5 rounded-xl bg-[#0e4b5d] text-white text-sm font-bold cursor-pointer disabled:opacity-60">
                Reserve selected samples
              </button>
            </form>

            <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-900 m-0">Your sample reservations</h3>
              {mySamples.length === 0 ? (
                <p className="text-xs text-slate-500 m-0">No active sample loans yet.</p>
              ) : (
                mySamples.map((s) => (
                  <div key={s.id} className="p-3 rounded-xl border border-slate-200 text-xs space-y-1">
                    <div className="flex justify-between gap-2">
                      <span className="font-mono font-bold text-[#0e4b5d]">{s.reservationRef}</span>
                      <span className="font-semibold text-slate-700">{s.status}</span>
                    </div>
                    <div>{s.items.length} sample(s) · Return due {s.returnDate}</div>
                    <SourceTimingMeta sourceLabel={s.sourceLabel} />
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* 4. Room Styling Board */}
        {activeTab === "styling" && (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900 m-0">Room styling & shoppable selections</h2>
                <p className="text-xs text-slate-500 m-0">Curate pieces into one room board, check the live catalog subtotal, and save for stylist review.</p>
              </div>
              <div className="flex items-center gap-2">
                <input type="text" value={stylingTitle} onChange={(e) => setStylingTitle(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-300 text-xs" />
                <button type="button" disabled={busy || stylingIds.length === 0} onClick={submitStylingBoard} className="px-4 py-2 rounded-xl bg-[#00A88F] text-white text-xs font-bold cursor-pointer disabled:opacity-50">
                  Save board ({stylingIds.length})
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {catalog.slice(0, 8).map((item) => {
                const picked = stylingIds.includes(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setStylingIds((prev) => toggleInList(prev, item.id, 8))}
                    className={`text-left p-3.5 rounded-2xl border transition-all cursor-pointer bg-white space-y-2 ${
                      picked ? "border-[#00A88F] ring-2 ring-[#00A88F]/20" : "border-slate-200 hover:border-slate-300"
                    }`}
                  >
                    <div className="flex justify-between items-start gap-2">
                      <span className="text-xs font-bold text-slate-900">{item.name}</span>
                      {picked && <CheckCircle2 className="w-4 h-4 text-[#00A88F] shrink-0" />}
                    </div>
                    <div className="text-xs font-semibold text-[#0e4b5d]">{item.priceDisplay}</div>
                    <AvailabilityBadge code={item.availabilityCode} label={item.availabilityLabel} />
                  </button>
                );
              })}
            </div>

            {stylingItems.length > 0 && (
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <div className="text-sm font-bold text-slate-900">
                  Indicative board subtotal: {formatPrice(stylingSubtotal)}
                </div>
                <div className="text-xs text-slate-500">
                  Source: Live Catalog pricing · Excludes freight, custom finishes, and tax.
                </div>
              </div>
            )}
          </div>
        )}

        {/* 5. Three-Option Budget Package */}
        {activeTab === "budget" && (
          <div className="space-y-5">
            <form onSubmit={loadBudgetOptions} className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-wrap items-end gap-3">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-700">Target budget (USD)</span>
                <input type="number" min={100} value={pkgBudget} onChange={(e) => setPkgBudget(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-300 text-sm w-40" />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-700">Category filter</span>
                <input type="text" value={pkgCategory} onChange={(e) => setPkgCategory(e.target.value)} placeholder="e.g. sofa, chair" className="px-3 py-2 rounded-xl border border-slate-300 text-sm w-44" />
              </label>
              <button type="submit" disabled={busy} className="px-4 py-2 rounded-xl bg-[#0e4b5d] text-white text-sm font-bold cursor-pointer">
                Build 3 options
              </button>
            </form>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              {budgetPackages.map((opt) => (
                <div key={opt.tier} className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-base font-bold text-slate-900 m-0">{opt.label}</h3>
                    <span className="text-sm font-extrabold text-[#0e4b5d]">
                      {opt.estimatedTotalUsd != null ? `USD ${opt.estimatedTotalUsd.toLocaleString()}` : "Quote on request"}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 m-0">{opt.description}</p>
                  <div className="space-y-2 flex-1">
                    {opt.items.map((item) => (
                      <div key={item.productId} className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 text-xs space-y-0.5">
                        <div className="flex justify-between gap-2 font-semibold text-slate-800">
                          <span className="truncate">{item.name}</span>
                          <span>{item.priceUsd != null ? `$${item.priceUsd}` : "Quote"}</span>
                        </div>
                        <div className="text-[11px] text-slate-500">{item.availabilityLabel} · {item.timingLabel}</div>
                      </div>
                    ))}
                  </div>
                  <SourceTimingMeta sourceLabel={opt.sourceLabel} />
                  <p className="text-[11px] text-slate-500 m-0">{opt.availabilityNote}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 6. CAD/BIM Specification Request */}
        {activeTab === "cad" && (
          <form onSubmit={submitCadRequest} className="max-w-2xl bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <h2 className="text-base font-bold text-slate-900 m-0">CAD / BIM specification request</h2>
            <p className="text-xs text-slate-500 m-0">Specify the model, file format, revision, and intended project use.</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="sm:col-span-2 block space-y-1">
                <span className="text-xs font-semibold text-slate-700">Product / model name</span>
                <input required type="text" value={cadModel} onChange={(e) => setCadModel(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-700">Format</span>
                <select value={cadFormat} onChange={(e) => setCadFormat(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white">
                  {CAD_BIM_FORMATS.map((f) => <option key={f} value={f}>{f}</option>)}
                </select>
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-700">Revision</span>
                <input required type="text" value={cadRevision} onChange={(e) => setCadRevision(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
              </label>
              <label className="sm:col-span-2 block space-y-1">
                <span className="text-xs font-semibold text-slate-700">Intended use</span>
                <select value={cadUse} onChange={(e) => setCadUse(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white">
                  <option>Design Concept</option>
                  <option>Permit Drawing</option>
                  <option>MEP Coordination</option>
                  <option>Shop Fabrication</option>
                  <option>Client Presentation</option>
                </select>
              </label>
              <label className="sm:col-span-2 block space-y-1">
                <span className="text-xs font-semibold text-slate-700">Notes</span>
                <textarea rows={2} value={cadNotes} onChange={(e) => setCadNotes(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
              </label>
            </div>
            <button type="submit" disabled={busy} className="px-5 py-2.5 rounded-xl bg-[#0e4b5d] text-white text-sm font-bold cursor-pointer">
              Request CAD/BIM package
            </button>
          </form>
        )}

        {/* 7. 3D Room Plan Preview & Version Approval */}
        {activeTab === "room-plan" && (
          <RoomPlan3DPreview
            isLoggedIn={isLoggedIn}
            savedPlans={roomPlans}
            onSaveVersion={async (payload) => {
              const saved = await saveRoomPlanVersion(payload);
              setRoomPlans((prev) => [saved, ...prev]);
            }}
            onApproveVersion={async (planId, note) => {
              const approved = await approveRoomPlanVersion(planId, note);
              setRoomPlans((prev) => prev.map((p) => (p.id === approved.id ? approved : p)));
            }}
          />
        )}

        {/* 8. Compatibility Check */}
        {activeTab === "compatibility" && (
          <CompatibilityCheckerPanel
            history={compatHistory}
            onResultSaved={(rec) => setCompatHistory((prev) => [rec, ...prev])}
          />
        )}

        {/* 9. Exact Product Configuration & Bundle Fit */}
        {activeTab === "configure" && (
          <BundleConfigPanel
            catalog={catalog}
            savedConfigs={savedConfigs}
            onSaved={(cfg) => setSavedConfigs((prev) => [cfg, ...prev])}
          />
        )}

        {/* 10. Current Specification / Certification Documents */}
        {activeTab === "documents" && (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900 m-0">Specification & certification documents</h2>
                <p className="text-xs text-slate-500 m-0">Shows only real documents attached to catalog records. Unattached items are clearly marked.</p>
              </div>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="search"
                  value={docSearch}
                  onChange={(e) => setDocSearch(e.target.value)}
                  placeholder="Filter product or SKU..."
                  className="pl-8 pr-3 py-1.5 rounded-xl border border-slate-300 text-xs"
                />
              </div>
            </div>
            <div className="divide-y divide-slate-100">
              {docs.slice(0, 20).map((d) => (
                <div key={d.productId} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                  <div>
                    <div className="font-bold text-slate-900">{d.productName} <span className="font-mono font-normal text-slate-500">({d.sku})</span></div>
                    <div className="text-slate-500">{d.statusLabel} · Source: {d.sourceLabel}</div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {d.documents.filter((doc) => isSafeReferenceUrl(doc.url) && doc.url.trim()).map((doc, idx) => (
                      <a key={idx} href={doc.url} target="_blank" rel="noopener noreferrer" className="px-2.5 py-1 rounded-lg bg-slate-100 text-[#0e4b5d] font-semibold no-underline">
                        {doc.title} ({doc.fileType})
                      </a>
                    ))}
                    {d.documents.length === 0 && d.certifications.length === 0 && (
                      <button type="button" onClick={() => navigate("/advice/cad")} className="px-2.5 py-1 rounded-lg border border-slate-200 text-slate-700 font-semibold cursor-pointer bg-white">
                        Request spec
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 11. Stock & Order/Quote Checks */}
        {activeTab === "stock" && (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900 m-0">Live catalog stock & timing check</h2>
                <p className="text-xs text-slate-500 m-0">{stockData?.sourceNote || "Checked against live catalog records."}</p>
              </div>
              <input
                type="search"
                value={stockSearch}
                onChange={(e) => setStockSearch(e.target.value)}
                placeholder="Search SKU or name..."
                className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs"
              />
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-slate-500">
                    <th className="py-2 pr-3">Product / SKU</th>
                    <th className="py-2 px-3">Availability</th>
                    <th className="py-2 px-3">Catalog Qty</th>
                    <th className="py-2 px-3">Price</th>
                    <th className="py-2 px-3">Source & timing</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(stockData?.items || []).map((item) => (
                    <tr key={item.productId}>
                      <td className="py-2.5 pr-3">
                        <div className="font-bold text-slate-900">{item.name}</div>
                        <div className="font-mono text-[11px] text-slate-500">{item.sku}</div>
                      </td>
                      <td className="py-2.5 px-3"><AvailabilityBadge code={item.availabilityCode} label={item.availabilityLabel} /></td>
                      <td className="py-2.5 px-3 font-mono">{item.stockQty != null ? item.stockQty : "Unverified"}</td>
                      <td className="py-2.5 px-3 font-semibold text-[#0e4b5d]">{item.priceDisplay}</td>
                      <td className="py-2.5 px-3 text-slate-500">{item.sourceLabel} · {item.timingLabel}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 12. Studio & Sample-Library Appointment */}
        {activeTab === "studio" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <form onSubmit={submitStudioVisit} className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
              <h2 className="text-base font-bold text-slate-900 m-0">Studio or sample-library visit</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700">Purpose</span>
                  <select value={visitPurpose} onChange={(e) => setVisitPurpose(e.target.value as StudioVisitPurpose)} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white">
                    <option value="SAMPLE_LIBRARY">Sample library pull</option>
                    <option value="SHOWROOM_TOUR">Showroom tour</option>
                    <option value="PROJECT_BRIEFING">Project briefing</option>
                    <option value="BATHROOM_SPECS">Bathroom & fixture specs</option>
                    <option value="TRADE_ACCOUNT_MEETING">Trade account meeting</option>
                  </select>
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700">Preferred date</span>
                  <input required type="date" value={visitDate} onChange={(e) => setVisitDate(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700">Time slot</span>
                  <select value={visitWindow} onChange={(e) => setVisitWindow(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white">
                    <option>09:30 AM – 11:00 AM</option>
                    <option>10:00 AM – 11:30 AM</option>
                    <option>01:30 PM – 03:00 PM</option>
                    <option>03:30 PM – 05:00 PM</option>
                  </select>
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700">Samples to prepare (comma separated)</span>
                  <input type="text" value={visitSamples} onChange={(e) => setVisitSamples(e.target.value)} placeholder="e.g. Teak veneer, Brushed brass" className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700">Your name</span>
                  <input required type="text" value={consultName} onChange={(e) => setConsultName(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700">Email</span>
                  <input required type="email" value={consultEmail} onChange={(e) => setConsultEmail(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
                </label>
                <label className="sm:col-span-2 block space-y-1">
                  <span className="text-xs font-semibold text-slate-700">Notes</span>
                  <textarea rows={2} value={visitNotes} onChange={(e) => setVisitNotes(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
                </label>
              </div>
              <button type="submit" disabled={busy} className="px-5 py-2.5 rounded-xl bg-[#0e4b5d] text-white text-sm font-bold cursor-pointer">
                Request appointment
              </button>
            </form>

            <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-900 m-0">Your studio appointments</h3>
              {studioVisits.length === 0 ? (
                <p className="text-xs text-slate-500 m-0">No studio visits requested yet.</p>
              ) : (
                studioVisits.map((v) => (
                  <div key={v.id} className="p-3 rounded-xl border border-slate-200 text-xs space-y-1">
                    <div className="flex justify-between gap-2">
                      <span className="font-mono font-bold text-[#0e4b5d]">{v.visitRef}</span>
                      <span className="font-semibold">{v.status}</span>
                    </div>
                    <div>{v.preferredDate} · {v.timeWindow}</div>
                    <div className="text-slate-500">{v.purpose.replace(/_/g, " ")}</div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
          </div>
        )}
      </div>
    </div>
  );
}
