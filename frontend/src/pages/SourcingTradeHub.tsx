import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Briefcase,
  Building2,
  CheckCircle2,
  Clock,
  FileCheck2,
  FileSpreadsheet,
  Factory,
  GitCompare,
  Lock,
  Package,
  PackageCheck,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Tag,
  UserPlus,
  Wrench,
  X,
  type LucideIcon,
} from "lucide-react";
import PageMetadata from "../components/PageMetadata";
import {
  AvailabilityBadge,
  CommercialStatusBadge,
  SourceTimingMeta,
} from "../components/advice/WorkflowBadges";
import HubFeatureCard from "../components/ui/HubFeatureCard";
import SupplierRegistrationPanel from "../components/suppliers/SupplierRegistrationPanel";
import SupplierRfqQuotationWorkspace from "../components/suppliers/SupplierRfqQuotationWorkspace";
import {
  SUPPLIER_HUB_CARDS,
  SUPPLIER_HUB_FILTERS,
  searchHubCards,
  type SupplierCardCategory,
} from "../../../shared/hubCardConfig";
import { useAuth } from "../Context/AuthContext";
import {
  acceptSourcingQuote,
  createSourcingRequest,
  createStockHold,
  decideSkuSubstitution,
  fetchB2bSummary,
  fetchCommercialOffers,
  fetchLiveCatalog,
  fetchLiveSuppliers,
  fetchMilestones,
  fetchMySourcingRequests,
  fetchSourcingRequestDetail,
  fetchStockHolds,
  submitCommercialOffer,
  type B2bSummaryResponse,
  type LiveSupplierSummary,
} from "../lib/adviceSourcingApi";
import {
  canSupplierEditSourcingRequest,
  isSafeReferenceUrl,
  type CatalogSummaryItem,
  type CommercialOfferRecord,
  type CommercialOfferType,
  type SkuSubstitutionReviewRecord,
  type SourcingQuoteVersionRecord,
  type SourcingRequestRecord,
  type SourcingRequestType,
  type StockHoldRecord,
  type SupplierOrderMilestoneRecord,
} from "../../../shared/adviceSourcingHelpers";

const TABS = [
  { key: "register", label: "Register Supplier", icon: UserPlus },
  { key: "rfq", label: "Trade & BOQ RFQ", icon: FileSpreadsheet },
  { key: "suppliers", label: "Supplier & Special Order", icon: Factory },
  { key: "stock-hold", label: "Stock Hold", icon: Clock },
  { key: "substitutions", label: "SKU Review & Quotes", icon: GitCompare },
  { key: "milestones", label: "Production Milestones", icon: Package },
  { key: "spares", label: "Spare Parts & B2B", icon: RefreshCw },
  { key: "offers", label: "Trade & Commercial Offers", icon: Tag },
] as const;

const SUPPLIER_CARD_ICON_MAP: Record<string, LucideIcon> = {
  UserPlus,
  FileSpreadsheet,
  Factory,
  Clock,
  RefreshCw,
  PackageCheck,
  Wrench,
  FileCheck2,
  Briefcase,
};

type TabKey = (typeof TABS)[number]["key"];

export default function SourcingTradeHub() {
  const { tab } = useParams<{ tab?: string }>();
  const navigate = useNavigate();
  const { isLoggedIn, user } = useAuth();

  const hasSelectedTab = Boolean(tab && TABS.some((t) => t.key === tab));
  const activeTab: TabKey = hasSelectedTab ? (tab as TabKey) : "register";
  const [categoryFilter, setCategoryFilter] = useState<"all" | SupplierCardCategory>("all");
  const [cardSearch, setCardSearch] = useState("");
  const visibleCards = searchHubCards(SUPPLIER_HUB_CARDS, categoryFilter, cardSearch);
  const activeCardSpec =
    SUPPLIER_HUB_CARDS.find((c) => c.key === activeTab) || SUPPLIER_HUB_CARDS[0];

  const handleSelectSupplierCard = (key: string, routeTo?: string) => {
    setNotice("");
    setErrorMsg("");
    if (routeTo) {
      navigate(routeTo);
      return;
    }
    navigate(`/suppliers/${key}`);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleCardSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (visibleCards.length > 0) {
      handleSelectSupplierCard(visibleCards[0].key, visibleCards[0].routeTo);
    }
  };

  const [catalog, setCatalog] = useState<CatalogSummaryItem[]>([]);
  const [suppliers, setSuppliers] = useState<LiveSupplierSummary[]>([]);
  const [myRequests, setMyRequests] = useState<SourcingRequestRecord[]>([]);
  const [selectedRef, setSelectedRef] = useState("");
  const [detailRequest, setDetailRequest] = useState<SourcingRequestRecord | null>(null);
  const [detailQuotes, setDetailQuotes] = useState<SourcingQuoteVersionRecord[]>([]);
  const [detailSubs, setDetailSubs] = useState<SkuSubstitutionReviewRecord[]>([]);
  const [stockHolds, setStockHolds] = useState<StockHoldRecord[]>([]);
  const [milestones, setMilestones] = useState<SupplierOrderMilestoneRecord[]>([]);
  const [offers, setOffers] = useState<CommercialOfferRecord[]>([]);
  const [b2bSummary, setB2bSummary] = useState<B2bSummaryResponse | null>(null);

  const [notice, setNotice] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [busy, setBusy] = useState(false);

  // Common contact
  const [contactName, setContactName] = useState(user?.name || "");
  const [contactEmail, setContactEmail] = useState(user?.email || "");
  const [projectSite] = useState("");
  const [requiredByDate] = useState("");

  // Supplier / special order
  const [supType, setSupType] = useState<SourcingRequestType>("SUPPLIER_QUALIFICATION");
  const [supTitle, setSupTitle] = useState("New supplier qualification enquiry");
  const [supNotes, setSupNotes] = useState("");
  const [supSelectedId, setSupSelectedId] = useState("");

  // Stock hold
  const [holdProductId, setHoldProductId] = useState("");
  const [holdQty, setHoldQty] = useState(2);
  const [holdHours, setHoldHours] = useState(48);
  const [holdNotes, setHoldNotes] = useState("");

  // Spare parts
  const [spareSku, setSpareSku] = useState("");
  const [spareQty, setSpareQty] = useState(1);
  const [spareNotes, setSpareNotes] = useState("");

  // Commercial offer proposal
  const [offerType, setOfferType] = useState<CommercialOfferType>("SPONSORED_COLLECTION");
  const [offerSupplier, setOfferSupplier] = useState("");
  const [offerTitle, setOfferTitle] = useState("");
  const [offerSummary, setOfferSummary] = useState("");
  const [offerSource, setOfferSource] = useState("Direct supplier submission");
  const [offerExpiry, setOfferExpiry] = useState("");
  const [offerPrice, setOfferPrice] = useState("");
  const [offerMoq, setOfferMoq] = useState("");

  // Substitution decision note
  const [subNote, setSubNote] = useState("");
  const [poFilter, setPoFilter] = useState("");

  useEffect(() => {
    fetchLiveCatalog()
      .then((list) => {
        setCatalog(list);
        if (list.length > 0) setHoldProductId((p) => p || list[0].id);
      })
      .catch(() => null);
    fetchLiveSuppliers().then(setSuppliers).catch(() => null);
    fetchCommercialOffers().then(setOffers).catch(() => null);
  }, []);

  useEffect(() => {
    if (!isLoggedIn) return;
    Promise.all([
      fetchMySourcingRequests().catch(() => []),
      fetchStockHolds().catch(() => []),
      fetchMilestones().catch(() => []),
      fetchB2bSummary().catch(() => null),
    ]).then(([reqs, holds, mls, b2b]) => {
      setMyRequests(reqs);
      setStockHolds(holds);
      setMilestones(mls);
      setB2bSummary(b2b);
      if (reqs.length > 0 && !selectedRef) setSelectedRef(reqs[0].referenceCode);
    });
  }, [isLoggedIn, selectedRef]);

  const loadRequestDetail = async (ref: string) => {
    if (!ref.trim()) return;
    setBusy(true);
    try {
      const detail = await fetchSourcingRequestDetail(ref.trim());
      setDetailRequest(detail.request);
      setDetailQuotes(detail.quotes);
      setDetailSubs(detail.substitutions);
      setErrorMsg("");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not load request.");
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (activeTab === "substitutions" && selectedRef && isLoggedIn) {
      void loadRequestDetail(selectedRef);
    }
  }, [activeTab, selectedRef, isLoggedIn]);

  const showSuccess = (msg: string) => {
    setErrorMsg("");
    setNotice(msg);
  };
  const showError = (err: unknown) => {
    setNotice("");
    setErrorMsg(err instanceof Error ? err.message : "Unable to complete request.");
  };

  const submitSupplierEnquiry = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const created = await createSourcingRequest({
        requestType: supType,
        supplierId: supSelectedId ? Number(supSelectedId) : null,
        title: supTitle,
        contactName: contactName || user?.name || "Buyer",
        contactEmail: contactEmail || user?.email || "buyer@example.com",
        projectSite,
        requiredByDate,
        details: { notes: supNotes },
      });
      setMyRequests((prev) => [created, ...prev]);
      showSuccess(`Enquiry submitted (${created.referenceCode}). Status: ${created.status} (never auto-approved).`);
    } catch (err) {
      showError(err);
    } finally {
      setBusy(false);
    }
  };

  const submitStockHold = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const hold = await createStockHold({
        productId: holdProductId,
        requestedQty: holdQty,
        holdHours,
        notes: holdNotes,
      });
      setStockHolds((prev) => [hold, ...prev]);
      showSuccess(`Stock hold ${hold.holdRef}: ${hold.status} · expires ${hold.expiresAt.slice(0, 16).replace("T", " ")}.`);
    } catch (err) {
      showError(err);
    } finally {
      setBusy(false);
    }
  };

  const submitSparePart = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const created = await createSourcingRequest({
        requestType: "SPARE_PART_REPEAT",
        title: `Spare part repeat: ${spareSku}`,
        contactName: contactName || user?.name || "Customer",
        contactEmail: contactEmail || user?.email || "customer@example.com",
        boqItems: [{ lineNo: 1, sku: spareSku, description: `Spare part ${spareSku}`, zone: "After-sales", unit: "pcs", quantity: spareQty, notes: spareNotes }],
      });
      setMyRequests((prev) => [created, ...prev]);
      showSuccess(`Spare-part order request created (${created.referenceCode}).`);
    } catch (err) {
      showError(err);
    } finally {
      setBusy(false);
    }
  };

  const handleOfferProposal = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const created = await submitCommercialOffer({
        offerType,
        supplierName: offerSupplier,
        title: offerTitle,
        summary: offerSummary,
        sourceLabel: offerSource,
        offerPrice: offerPrice ? Number(offerPrice) : null,
        moq: offerMoq ? Number(offerMoq) : null,
        expiresAt: offerExpiry,
      });
      setOffers((prev) => [created, ...prev]);
      setOfferTitle("");
      setOfferSummary("");
      showSuccess(`Proposal ${created.offerRef} queued for Commercial Review before publication.`);
    } catch (err) {
      showError(err);
    } finally {
      setBusy(false);
    }
  };

  const handleAcceptQuote = async (quoteId: number) => {
    setBusy(true);
    try {
      await acceptSourcingQuote(quoteId);
      if (selectedRef) await loadRequestDetail(selectedRef);
      showSuccess("Quote version accepted and recorded in audit trail.");
    } catch (err) {
      showError(err);
    } finally {
      setBusy(false);
    }
  };

  const handleDecideSub = async (subId: number, decision: "APPROVED" | "REJECTED") => {
    setBusy(true);
    try {
      await decideSkuSubstitution(subId, decision, subNote);
      setSubNote("");
      if (selectedRef) await loadRequestDetail(selectedRef);
      showSuccess(`Substitution ${decision.toLowerCase()} by authorized customer.`);
    } catch (err) {
      showError(err);
    } finally {
      setBusy(false);
    }
  };

  const visibleMilestones = poFilter.trim()
    ? milestones.filter((m) => m.poNumber.toLowerCase().includes(poFilter.trim().toLowerCase()))
    : milestones;

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-900">
      <PageMetadata
        title="Suppliers Hub — Onboarding, BOQ RFQs, Compliance & Trade Orders | Perry Matilda"
        description="Register as an approved furniture & architectural supplier with encrypted compliance documents, submit BOQ RFQs, manage stock holds, SKU approvals, and trade offers."
      />

      <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 pt-6 pb-12 space-y-6">
        {!hasSelectedTab ? (
          <>
            {/* Top Filter + Direct Card Search Bar */}
            <section
              aria-label="Supplier categories and search"
              className="flex flex-col lg:flex-row lg:items-center justify-between gap-3"
            >
              <div
                className="flex flex-wrap items-center gap-2"
                role="tablist"
                aria-label="Filter supplier workflows"
              >
                {SUPPLIER_HUB_FILTERS.map((f) => {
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
                    aria-label="Search supplier cards"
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

                <Link
                  to="/partners"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-none bg-white hover:bg-neutral-950 border border-neutral-900 !text-neutral-950 hover:!text-white text-[11px] font-extrabold uppercase tracking-[0.12em] no-underline whitespace-nowrap shrink-0 transition-colors"
                >
                  <Building2 className="w-3.5 h-3.5" />
                  PARTNER PORTAL
                </Link>
                <Link
                  to="/customers"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-none !bg-neutral-950 hover:!bg-[#0e4b5d] border border-neutral-950 hover:border-[#0e4b5d] !text-white text-[11px] font-extrabold uppercase tracking-[0.12em] no-underline whitespace-nowrap shrink-0 transition-colors"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  CUSTOMERS
                </Link>
              </div>
            </section>

            {/* Glossy 3D Live-Effect 3x3 Card Grid (cards open their own page) */}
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
                aria-label="Supplier hub cards"
                className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5"
              >
                {visibleCards.map((card) => {
                  const CardIcon = SUPPLIER_CARD_ICON_MAP[card.iconName] || Factory;
                  return (
                    <HubFeatureCard
                      key={card.key}
                      line1={card.line1}
                      line2={card.line2}
                      cta={card.cta}
                      palette={card.palette}
                      effect={card.effect}
                      icon={CardIcon}
                      onClick={() => handleSelectSupplierCard(card.key, card.routeTo)}
                    />
                  );
                })}
              </section>
            )}

            {/* Logged-in Supplier Quick Portal List of RFQs & Quotations with Images */}
            {isLoggedIn && myRequests.length > 0 && (
              <section
                aria-label="Your supplier RFQs and quotations"
                className="bg-white rounded-none border border-neutral-200 p-5 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <FileSpreadsheet className="w-4 h-4 text-[#0c3c4b]" aria-hidden="true" />
                    <h2 className="m-0 text-sm sm:text-base font-extrabold uppercase tracking-[0.04em] text-neutral-950">
                      YOUR PORTAL RFQS &amp; QUOTATIONS ({myRequests.length})
                    </h2>
                  </div>
                  <Link
                    to="/suppliers/rfq"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-none !bg-neutral-950 hover:!bg-[#0e4b5d] !text-white text-[11px] font-extrabold uppercase tracking-[0.12em] no-underline transition-colors"
                  >
                    OPEN RFQ WORKSPACE
                  </Link>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {myRequests.slice(0, 6).map((req) => {
                    const editable = canSupplierEditSourcingRequest(req, false).allowed;
                    const thumbs = [
                      ...(req.linkedProducts || []).map((p) => ({
                        src: p.image,
                        label: p.name,
                      })),
                      ...(req.requestedServices || []).map((s) => ({
                        src: s.image,
                        label: s.title,
                      })),
                      ...(req.customRequirements || []).map((c) => ({
                        src: c.imageUrl,
                        label: c.title,
                      })),
                    ]
                      .filter((t) => t.src && isSafeReferenceUrl(t.src))
                      .slice(0, 4);

                    return (
                      <article
                        key={req.id}
                        className="rounded-xl border border-slate-200 p-3.5 space-y-2.5 flex flex-col justify-between bg-slate-50/40"
                      >
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-[11px] font-bold text-[#0c3c4b]">
                              {req.referenceCode}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                                req.editLocked || req.adminViewedAt
                                  ? "bg-rose-50 text-rose-800 border-rose-200"
                                  : editable
                                  ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                                  : "bg-slate-100 text-slate-600 border-slate-200"
                              }`}
                            >
                              {req.editLocked || req.adminViewedAt
                                ? "Locked · Admin Viewed"
                                : editable
                                ? req.status === "DRAFT"
                                  ? "Draft · Editable"
                                  : "Submitted · Re-Editable"
                                : req.status}
                            </span>
                          </div>
                          <div className="text-xs font-bold text-slate-900 line-clamp-1">
                            {req.title}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {(req.linkedProducts || []).length} products ·{" "}
                            {(req.requestedServices || []).length} services ·{" "}
                            {(req.customRequirements || []).length} custom
                          </div>
                          {thumbs.length > 0 && (
                            <div className="flex items-center gap-1.5 pt-1">
                              {thumbs.map((t, i) => (
                                <img
                                  key={i}
                                  src={t.src}
                                  alt={t.label}
                                  loading="lazy"
                                  className="w-10 h-10 rounded-lg object-cover border border-slate-200"
                                />
                              ))}
                            </div>
                          )}
                        </div>
                        <Link
                          to="/suppliers/rfq"
                          className="text-xs font-bold !text-[#0c3c4b] hover:!text-[#00A88F] no-underline"
                        >
                          {editable ? "Edit / Manage →" : "View Locked RFQ →"}
                        </Link>
                      </article>
                    );
                  })}
                </div>
              </section>
            )}
          </>
        ) : (
          /* Dedicated Form / Workflow Page for Selected Card */
          <div id="supplier-workspace" className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-200 pb-4">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => navigate("/suppliers")}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-none bg-white border border-neutral-900 hover:bg-neutral-950 text-[11px] font-extrabold uppercase tracking-[0.12em] text-neutral-950 hover:text-white cursor-pointer whitespace-nowrap shrink-0 transition-colors"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  SUPPLIERS
                </button>
                <h1 className="m-0 text-lg sm:text-2xl font-extrabold uppercase tracking-[0.04em] text-neutral-950 truncate">
                  {activeCardSpec.line1} {activeCardSpec.line2}
                </h1>
              </div>

              <div className="flex items-center gap-2">
                <Link
                  to="/partners"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-none bg-white hover:bg-neutral-950 border border-neutral-900 !text-neutral-950 hover:!text-white text-[11px] font-extrabold uppercase tracking-[0.12em] no-underline whitespace-nowrap shrink-0 transition-colors"
                >
                  <Building2 className="w-3.5 h-3.5" />
                  PARTNER PORTAL
                </Link>
              </div>
            </div>

        {notice && (
          <div role="status" className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{notice}</span>
          </div>
        )}
        {errorMsg && (
          <div role="alert" className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-sm">
            {errorMsg}
          </div>
        )}

        {/* 0. Supplier Registration & Compliance Onboarding */}
        {activeTab === "register" && <SupplierRegistrationPanel />}

        {/* 1. Supplier RFQ & Quotation Builder (Products, Services, Custom + Images + Edit/Re-Edit Lock) */}
        {activeTab === "rfq" && (
          <SupplierRfqQuotationWorkspace
            initialCatalog={catalog}
            onRequestsChange={(next) => {
              setMyRequests(next);
              if (next.length > 0 && !selectedRef) setSelectedRef(next[0].referenceCode);
            }}
          />
        )}

        {/* 2. Supplier Qualification, Sample Order & Special Order */}
        {activeTab === "suppliers" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <form onSubmit={submitSupplierEnquiry} className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
              <h2 className="text-base font-bold text-slate-900 m-0">Supplier qualification, sample order & special order</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700">Request type</span>
                  <select value={supType} onChange={(e) => setSupType(e.target.value as SourcingRequestType)} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white">
                    <option value="SUPPLIER_QUALIFICATION">Supplier qualification</option>
                    <option value="SUPPLIER_SAMPLE_ORDER">Supplier sample order</option>
                    <option value="SPECIAL_ORDER">Special-order enquiry</option>
                  </select>
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700">Existing supplier (optional)</span>
                  <select value={supSelectedId} onChange={(e) => setSupSelectedId(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white">
                    <option value="">New / unlisted supplier</option>
                    {suppliers.map((s) => (
                      <option key={s.id} value={s.id}>{s.name} ({s.approvalNote})</option>
                    ))}
                  </select>
                </label>
                <label className="sm:col-span-2 block space-y-1">
                  <span className="text-xs font-semibold text-slate-700">Title</span>
                  <input required type="text" value={supTitle} onChange={(e) => setSupTitle(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700">Contact name</span>
                  <input required type="text" value={contactName} onChange={(e) => setContactName(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700">Email</span>
                  <input required type="email" value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
                </label>
                <label className="sm:col-span-2 block space-y-1">
                  <span className="text-xs font-semibold text-slate-700">Specifications, certifications, or sample notes</span>
                  <textarea rows={3} value={supNotes} onChange={(e) => setSupNotes(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
                </label>
              </div>
              <button type="submit" disabled={busy} className="px-5 py-2.5 rounded-none bg-neutral-950 hover:bg-[#0e4b5d] text-white text-[11px] font-extrabold uppercase tracking-[0.14em] border-0 cursor-pointer transition-colors">
                SUBMIT SOURCING ENQUIRY
              </button>
            </form>

            <div className="lg:col-span-5 bg-white rounded-none border border-neutral-200 p-5 space-y-3">
              <h3 className="text-sm font-extrabold uppercase tracking-[0.04em] text-neutral-950 m-0">DIRECTORY SUPPLIERS</h3>
              {suppliers.length === 0 ? (
                <p className="text-xs text-slate-500 m-0">No directory suppliers loaded yet.</p>
              ) : (
                suppliers.slice(0, 8).map((s) => (
                  <div key={s.id} className="p-3 rounded-none border border-neutral-200 text-xs space-y-0.5">
                    <div className="font-bold text-slate-900">{s.name}</div>
                    <div className="text-slate-500">{s.category} · Terms: {s.paymentTerms} · {s.approvalNote}</div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* 3. Confirmed-Stock Reservation with Expiry */}
        {activeTab === "stock-hold" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <form onSubmit={submitStockHold} className="lg:col-span-6 bg-white rounded-none border border-neutral-200 p-6 space-y-4">
              <h2 className="text-sm sm:text-base font-extrabold uppercase tracking-[0.04em] text-neutral-950 m-0">CONFIRMED-STOCK RESERVATION</h2>
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-700">Catalog SKU</span>
                <select value={holdProductId} onChange={(e) => setHoldProductId(e.target.value)} className="w-full px-3 py-2 rounded-none border border-neutral-300 text-sm bg-white">
                  {catalog.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.sku}) — {c.stockQty != null ? `${c.stockQty} in catalog` : "Unverified qty"}
                    </option>
                  ))}
                </select>
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700">Quantity</span>
                  <input type="number" min={1} max={5000} value={holdQty} onChange={(e) => setHoldQty(Number(e.target.value) || 1)} className="w-full px-3 py-2 rounded-none border border-neutral-300 text-sm" />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700">Hold duration</span>
                  <select value={holdHours} onChange={(e) => setHoldHours(Number(e.target.value))} className="w-full px-3 py-2 rounded-none border border-neutral-300 text-sm bg-white">
                    <option value={24}>24 hours</option>
                    <option value={48}>48 hours</option>
                    <option value={72}>72 hours</option>
                  </select>
                </label>
              </div>
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-700">Project note</span>
                <input type="text" value={holdNotes} onChange={(e) => setHoldNotes(e.target.value)} className="w-full px-3 py-2 rounded-none border border-neutral-300 text-sm" />
              </label>
              <button type="submit" disabled={busy} className="px-5 py-2.5 rounded-none bg-neutral-950 hover:bg-[#0e4b5d] text-white text-[11px] font-extrabold uppercase tracking-[0.14em] border-0 cursor-pointer transition-colors">
                REQUEST STOCK HOLD
              </button>
            </form>

            <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-900 m-0">Your stock holds</h3>
              {stockHolds.length === 0 ? (
                <p className="text-xs text-slate-500 m-0">No stock holds recorded yet.</p>
              ) : (
                stockHolds.map((h) => (
                  <div key={h.id} className="p-3.5 rounded-xl border border-slate-200 text-xs space-y-1.5">
                    <div className="flex justify-between gap-2 items-center">
                      <span className="font-mono font-bold text-[#0e4b5d]">{h.holdRef}</span>
                      <AvailabilityBadge code={h.status} label={h.status.replace(/_/g, " ")} />
                    </div>
                    <div className="font-semibold text-slate-900">{h.productName} × {h.requestedQty}</div>
                    <SourceTimingMeta sourceLabel={h.sourceLabel} timingLabel={h.timingLabel} expiresAt={h.expiresAt} />
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* 4. Original-vs-Alternative SKU Substitution Review & Quote Versions */}
        {activeTab === "substitutions" && (
          <div className="space-y-5">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-wrap items-center gap-3">
              <input
                type="text"
                value={selectedRef}
                onChange={(e) => setSelectedRef(e.target.value)}
                placeholder="Sourcing ref (e.g. SRC-2026-...)"
                className="flex-1 min-w-[220px] px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono"
              />
              <button
                type="button"
                onClick={() => loadRequestDetail(selectedRef)}
                className="px-4 py-2 rounded-xl bg-[#0e4b5d] text-white text-xs font-bold cursor-pointer"
              >
                Load quotes & substitutes
              </button>
              {myRequests.slice(0, 4).map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setSelectedRef(r.referenceCode)}
                  className="px-3 py-1.5 rounded-full bg-slate-100 text-slate-700 text-xs font-mono border-0 cursor-pointer"
                >
                  {r.referenceCode}
                </button>
              ))}
            </div>

            {detailRequest && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Quote versions */}
                <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
                  <h3 className="text-sm font-bold text-slate-900 m-0">Versioned quotes for {detailRequest.referenceCode}</h3>
                  {detailQuotes.length === 0 ? (
                    <p className="text-xs text-slate-500 m-0">No quote issued yet. Our sourcing desk will add a versioned quote with expiry.</p>
                  ) : (
                    detailQuotes.map((q) => {
                      const expired = Boolean(q.expiresAt && new Date(q.expiresAt).getTime() < Date.now());
                      return (
                        <div key={q.id} className="p-4 rounded-xl border border-slate-200 space-y-2 text-xs">
                          <div className="flex justify-between items-center gap-2">
                            <span className="font-bold text-slate-900">Version {q.versionNumber} · {q.currency} {q.totalAmount.toLocaleString()}</span>
                            <span className={`px-2 py-0.5 rounded-full font-semibold ${expired ? "bg-rose-50 text-rose-800" : "bg-slate-100 text-slate-700"}`}>
                              {expired ? "Expired" : q.status}
                            </span>
                          </div>
                          <SourceTimingMeta sourceLabel={q.sourceLabel} timingLabel={q.leadTimeSummary} expiresAt={q.expiresAt} />
                          {q.status === "ISSUED" && !expired && isLoggedIn && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleAcceptQuote(q.id)}
                              className="px-3.5 py-1.5 rounded-lg bg-[#00A88F] text-white text-xs font-bold cursor-pointer"
                            >
                              Accept quote v{q.versionNumber}
                            </button>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Original vs Alternative SKU substitution review */}
                <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-[#0e4b5d]" />
                    <h3 className="text-sm font-bold text-slate-900 m-0">Original vs. alternative SKU review</h3>
                  </div>
                  <p className="text-[11px] text-slate-500 m-0">
                    Substitutes are never applied automatically — an authorized customer decision is recorded in the audit trail.
                  </p>
                  {detailSubs.length === 0 ? (
                    <p className="text-xs text-slate-500 m-0">No substitution reviews proposed for this request.</p>
                  ) : (
                    detailSubs.map((s) => (
                      <div key={s.id} className="p-4 rounded-xl border border-slate-200 space-y-3 text-xs">
                        <div className="flex justify-between gap-2">
                          <span className="font-mono font-bold text-[#0e4b5d]">{s.reviewRef}</span>
                          <span className="font-bold text-slate-800">{s.decision.replace(/_/g, " ")}</span>
                        </div>
                        <div className="grid grid-cols-2 gap-3 bg-slate-50 rounded-xl p-3">
                          <div>
                            <div className="text-[10px] uppercase font-bold text-slate-500">Original SKU</div>
                            <div className="font-bold text-slate-900">{s.originalName}</div>
                            <div className="font-mono text-slate-600">{s.originalSku}</div>
                            <div>{s.originalPriceUsd != null ? `USD ${s.originalPriceUsd}` : "Unpriced"} · {s.originalAvailability}</div>
                          </div>
                          <div>
                            <div className="text-[10px] uppercase font-bold text-[#00A88F]">Proposed Alternative</div>
                            <div className="font-bold text-slate-900">{s.alternativeName}</div>
                            <div className="font-mono text-slate-600">{s.alternativeSku}</div>
                            <div>{s.alternativePriceUsd != null ? `USD ${s.alternativePriceUsd}` : "Unpriced"} · {s.alternativeAvailability}</div>
                          </div>
                        </div>
                        <SourceTimingMeta sourceLabel={s.sourceLabel} expiresAt={s.quoteExpiresAt} />
                        <div className="text-slate-700"><strong>Reason:</strong> {s.reason}</div>
                        {s.decision === "PENDING_CUSTOMER_DECISION" && isLoggedIn && (
                          <div className="space-y-2 pt-1">
                            <input
                              type="text"
                              value={subNote}
                              onChange={(e) => setSubNote(e.target.value)}
                              placeholder="Optional decision note"
                              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs"
                            />
                            <div className="flex gap-2">
                              <button type="button" disabled={busy} onClick={() => handleDecideSub(s.id, "APPROVED")} className="px-3 py-1.5 rounded-lg bg-[#00A88F] text-white font-bold cursor-pointer">
                                Approve substitute
                              </button>
                              <button type="button" disabled={busy} onClick={() => handleDecideSub(s.id, "REJECTED")} className="px-3 py-1.5 rounded-lg bg-rose-600 text-white font-bold cursor-pointer">
                                Reject & keep original
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* 5. Supplier Production Milestones */}
        {activeTab === "milestones" && (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900 m-0">Supplier purchase & production milestones</h2>
                <p className="text-xs text-slate-500 m-0">Company-scoped production tracking sourced directly from supplier updates.</p>
              </div>
              <input
                type="search"
                value={poFilter}
                onChange={(e) => setPoFilter(e.target.value)}
                placeholder="Filter by PO number..."
                className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-mono"
              />
            </div>
            {visibleMilestones.length === 0 ? (
              <p className="text-xs text-slate-500 m-0">
                {isLoggedIn ? "No production milestones posted for your company yet." : "Sign in to view private company order milestones."}
              </p>
            ) : (
              <div className="space-y-2.5">
                {visibleMilestones.map((m) => (
                  <div key={m.id} className="p-3.5 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div>
                      <div className="font-bold text-slate-900">{m.poNumber} — {m.milestoneCode.replace(/_/g, " ")}</div>
                      <div className="text-slate-500">{m.supplierName} · Source: {m.sourceLabel}</div>
                    </div>
                    <div className="flex items-center gap-3">
                      {m.expectedDate && <span className="text-slate-600">ETA: {m.expectedDate}</span>}
                      <span className="px-2.5 py-0.5 rounded-full bg-slate-100 font-semibold text-slate-800">{m.status}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 6. Spare Parts & B2B Account Repeat Procurement */}
        {activeTab === "spares" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <form onSubmit={submitSparePart} className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
              <h2 className="text-base font-bold text-slate-900 m-0">Repeat spare-part order</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700">Part / SKU code</span>
                  <input required type="text" value={spareSku} onChange={(e) => setSpareSku(e.target.value)} placeholder="e.g. CART-35MM" className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono" />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-slate-700">Quantity</span>
                  <input required type="number" min={1} value={spareQty} onChange={(e) => setSpareQty(Number(e.target.value) || 1)} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
                </label>
                <label className="sm:col-span-2 block space-y-1">
                  <span className="text-xs font-semibold text-slate-700">Original order / notes</span>
                  <input type="text" value={spareNotes} onChange={(e) => setSpareNotes(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
                </label>
              </div>
              <button type="submit" disabled={busy} className="px-5 py-2.5 rounded-none bg-neutral-950 hover:bg-[#0e4b5d] text-white text-[11px] font-extrabold uppercase tracking-[0.14em] border-0 cursor-pointer transition-colors">
                REQUEST SPARE PART
              </button>
            </form>

            <div className="lg:col-span-6 bg-white rounded-none border border-neutral-200 p-6 space-y-3">
              <div className="flex items-center gap-2">
                <Building2 className="w-4 h-4 text-[#0e4b5d]" />
                <h3 className="text-sm font-extrabold uppercase tracking-[0.04em] text-neutral-950 m-0">B2B ACCOUNT &amp; REPEAT PROCUREMENT</h3>
              </div>
              {!isLoggedIn ? (
                <p className="text-xs text-slate-500 m-0">Sign in to view your private company trade account and reorder history.</p>
              ) : !b2bSummary || b2bSummary.companies.length === 0 ? (
                <p className="text-xs text-slate-500 m-0">No linked B2B company account yet. Submit a supplier/trade enquiry to enroll.</p>
              ) : (
                b2bSummary.companies.map((c) => (
                  <div key={c.id} className="p-3.5 rounded-none border border-neutral-200 text-xs space-y-1">
                    <div className="flex justify-between gap-2 font-bold text-slate-900">
                      <span>{c.companyName}</span>
                      <span className="font-mono text-[#0e4b5d]">{c.accountCode}</span>
                    </div>
                    <div className="text-slate-600">{c.sector} · Terms: {c.paymentTerms} · Status: {c.status}</div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* 7. Clearance, Sponsored Supplier Collections & Private-Label Proposals */}
        {activeTab === "offers" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 space-y-3">
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-[#0e4b5d]" />
                <h2 className="text-sm sm:text-base font-extrabold uppercase tracking-[0.04em] text-neutral-950 m-0">APPROVED COMMERCIAL OFFERS</h2>
              </div>
              {offers.length === 0 ? (
                <div className="bg-white rounded-none border border-neutral-200 p-8 text-center text-xs text-neutral-500">
                  No commercially approved offers published yet.
                </div>
              ) : (
                offers.map((o) => (
                  <div key={o.id} className="bg-white rounded-none border border-neutral-200 p-5 space-y-2 text-xs">
                    <div className="flex flex-wrap justify-between items-center gap-2">
                      <span className="font-bold text-sm text-slate-900">{o.title}</span>
                      <CommercialStatusBadge status={o.reviewStatus} />
                    </div>
                    <div className="text-slate-600">{o.summary}</div>
                    <div className="flex flex-wrap gap-3 font-semibold text-[#0e4b5d]">
                      <span>{o.offerType.replace(/_/g, " ")}</span>
                      <span>{o.offerPrice != null ? `${o.currency} ${o.offerPrice.toLocaleString()}` : "Price on enquiry"}</span>
                      {o.moq != null && <span>MOQ: {o.moq}</span>}
                    </div>
                    <SourceTimingMeta sourceLabel={o.sourceLabel} timingLabel={o.timingLabel} expiresAt={o.expiresAt} />
                  </div>
                ))
              )}
            </div>

            <form onSubmit={handleOfferProposal} className="lg:col-span-5 bg-white rounded-none border border-neutral-200 p-5 space-y-3 h-fit">
              <h3 className="text-sm font-extrabold uppercase tracking-[0.04em] text-neutral-950 m-0">SUBMIT COMMERCIAL OFFER PROPOSAL</h3>
              <select value={offerType} onChange={(e) => setOfferType(e.target.value as CommercialOfferType)} className="w-full px-3 py-2 rounded-none border border-neutral-300 text-xs bg-white">
                <option value="SPONSORED_COLLECTION">Sponsored supplier collection</option>
                <option value="PRIVATE_LABEL">Private-label proposal</option>
                <option value="CLEARANCE">Negotiated clearance offer</option>
              </select>
              <input required type="text" value={offerSupplier} onChange={(e) => setOfferSupplier(e.target.value)} placeholder="Supplier / brand name" className="w-full px-3 py-2 rounded-none border border-neutral-300 text-xs" />
              <input required type="text" value={offerTitle} onChange={(e) => setOfferTitle(e.target.value)} placeholder="Offer title" className="w-full px-3 py-2 rounded-none border border-neutral-300 text-xs" />
              <textarea required rows={3} value={offerSummary} onChange={(e) => setOfferSummary(e.target.value)} placeholder="Scope, specifications, packaging or clearance terms" className="w-full px-3 py-2 rounded-none border border-neutral-300 text-xs" />
              <div className="grid grid-cols-2 gap-2">
                <input type="number" min={0} value={offerPrice} onChange={(e) => setOfferPrice(e.target.value)} placeholder="Price (optional)" className="px-3 py-2 rounded-none border border-neutral-300 text-xs" />
                <input type="number" min={1} value={offerMoq} onChange={(e) => setOfferMoq(e.target.value)} placeholder="MOQ (optional)" className="px-3 py-2 rounded-none border border-neutral-300 text-xs" />
              </div>
              <input required type="text" value={offerSource} onChange={(e) => setOfferSource(e.target.value)} placeholder="Source label" className="w-full px-3 py-2 rounded-none border border-neutral-300 text-xs" />
              <input type="date" value={offerExpiry} onChange={(e) => setOfferExpiry(e.target.value)} className="w-full px-3 py-2 rounded-none border border-neutral-300 text-xs" />
              <button type="submit" disabled={busy || !isLoggedIn} className="w-full py-2.5 rounded-none bg-neutral-950 hover:bg-[#0e4b5d] disabled:opacity-50 text-white text-[11px] font-extrabold uppercase tracking-[0.14em] border-0 cursor-pointer transition-colors">
                {isLoggedIn ? "SUBMIT FOR COMMERCIAL REVIEW" : "SIGN IN TO SUBMIT PROPOSAL"}
              </button>
            </form>
          </div>
        )}
          </div>
        )}
      </div>
    </div>
  );
}
