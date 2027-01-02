import { useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import { Link } from "react-router-dom";
import {
  Check,
  CheckCircle2,
  ChevronDown,
  Edit3,
  Eye,
  FileSpreadsheet,
  ImagePlus,
  Layers,
  Lock,
  Package,
  Plus,
  Search,
  Send,
  ShieldAlert,
  Sparkles,
  Trash2,
  Unlock,
  Upload,
  Wrench,
  X,
} from "lucide-react";
import { useAuth } from "../../Context/AuthContext";
import { services as BUNDLED_SERVICE_MEDIA } from "../../Context/services";
import {
  createSourcingRequest,
  fetchLiveCatalog,
  fetchMySourcingRequests,
  updateSourcingRequest,
  uploadSupplierRequirementImage,
} from "../../lib/adviceSourcingApi";
import { fetchServiceCatalog } from "../../lib/serviceCentreApi";
import {
  canSupplierEditSourcingRequest,
  countSourcingAttachmentItems,
  formatSourcingStatusLabel,
  isSafeReferenceUrl,
  type CatalogSummaryItem,
  type CustomRequirementRfqItem,
  type LinkedProductRfqItem,
  type RequestedServiceRfqItem,
  type SourcingRequestRecord,
  type SourcingRequestType,
} from "../../../../shared/adviceSourcingHelpers";
import {
  filterSimpleServiceList,
  getCompactServiceLabel,
  matchesCompactServiceQuery,
} from "../../../../shared/serviceSearchListHelpers";
import type { ServiceDefinitionRecord } from "../../../../shared/serviceCentreHelpers";
import { formatServiceCategoryLabel } from "../../../../shared/serviceDiscoveryHelpers";

interface PickerServiceOption {
  serviceId: string;
  slug: string;
  title: string;
  category: string;
  categoryLabel: string;
  image: string;
  durationLabel: string;
}

interface SupplierRfqQuotationWorkspaceProps {
  /** Optional external catalog to avoid double-fetching when mounted inside SourcingTradeHub */
  initialCatalog?: CatalogSummaryItem[];
  /** Optional callback whenever requests list changes */
  onRequestsChange?: (requests: SourcingRequestRecord[]) => void;
  /** Optional compact header mode for embedding inside Partner Portal */
  embeddedInPortal?: boolean;
}

function pickServiceFallbackImage(index: number, title: string, category: string): string {
  const hay = `${title} ${category}`.toLowerCase();
  if (hay.includes("door") || hay.includes("window")) return BUNDLED_SERVICE_MEDIA[0]?.image || "";
  if (hay.includes("partition") || hay.includes("glass")) return BUNDLED_SERVICE_MEDIA[1]?.image || "";
  if (hay.includes("design") || hay.includes("layout") || hay.includes("interior"))
    return BUNDLED_SERVICE_MEDIA[10]?.image || "";
  if (hay.includes("repair") || hay.includes("care") || hay.includes("clean") || hay.includes("restor"))
    return BUNDLED_SERVICE_MEDIA[11]?.image || "";
  if (hay.includes("custom") || hay.includes("fabricat") || hay.includes("bespoke"))
    return BUNDLED_SERVICE_MEDIA[4]?.image || "";
  if (hay.includes("site") || hay.includes("measure") || hay.includes("survey"))
    return BUNDLED_SERVICE_MEDIA[9]?.image || "";
  if (hay.includes("deliver") || hay.includes("install") || hay.includes("assembl"))
    return BUNDLED_SERVICE_MEDIA[6]?.image || "";
  return BUNDLED_SERVICE_MEDIA[index % BUNDLED_SERVICE_MEDIA.length]?.image || "";
}

function safeDisplayImg(url?: string | null, fallbackIndex = 0): string {
  const trimmed = (url || "").trim();
  if (trimmed && isSafeReferenceUrl(trimmed)) return trimmed;
  return BUNDLED_SERVICE_MEDIA[fallbackIndex % BUNDLED_SERVICE_MEDIA.length]?.image || "";
}

function sanitizeImageForApi(url?: string | null): string {
  const trimmed = (url || "").trim();
  if (!trimmed) return "";
  return isSafeReferenceUrl(trimmed) ? trimmed : "";
}

export default function SupplierRfqQuotationWorkspace({
  initialCatalog,
  onRequestsChange,
  embeddedInPortal = false,
}: SupplierRfqQuotationWorkspaceProps) {
  const { isLoggedIn, user } = useAuth();

  // Live datasets
  const [catalog, setCatalog] = useState<CatalogSummaryItem[]>(initialCatalog || []);
  const [serviceOptions, setServiceOptions] = useState<PickerServiceOption[]>([]);
  const [myRequests, setMyRequests] = useState<SourcingRequestRecord[]>([]);
  const [loadingData, setLoadingData] = useState(true);

  // Composer mode (null = creating new RFQ, record = editing draft or re-editing submitted)
  const [editingRecord, setEditingRecord] = useState<SourcingRequestRecord | null>(null);
  const [activeBuilderTab, setActiveBuilderTab] = useState<"products" | "services" | "custom">("products");
  const [productQuery, setProductQuery] = useState("");
  const [serviceQuery, setServiceQuery] = useState("");
  const [serviceListOpen, setServiceListOpen] = useState(false);
  const serviceSearchRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!serviceListOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (serviceSearchRef.current && !serviceSearchRef.current.contains(e.target as Node)) {
        setServiceListOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [serviceListOpen]);

  // Core RFQ fields
  const [requestType, setRequestType] = useState<SourcingRequestType>("TRADE_BULK_RFQ");
  const [title, setTitle] = useState("");
  const [contactName, setContactName] = useState(user?.name || "");
  const [contactEmail, setContactEmail] = useState(user?.email || "");
  const [contactPhone, setContactPhone] = useState(user?.phone || "");
  const [projectSite, setProjectSite] = useState("");
  const [requiredByDate, setRequiredByDate] = useState("");
  const [currency, setCurrency] = useState<"USD" | "LKR" | "EUR" | "GBP" | "AED">("USD");
  const [notes, setNotes] = useState("");

  // Rich attached items (all with images)
  const [linkedProducts, setLinkedProducts] = useState<LinkedProductRfqItem[]>([]);
  const [requestedServices, setRequestedServices] = useState<RequestedServiceRfqItem[]>([]);
  const [customRequirements, setCustomRequirements] = useState<CustomRequirementRfqItem[]>([]);

  // Custom requirement mini-form
  const [customTitle, setCustomTitle] = useState("");
  const [customSpec, setCustomSpec] = useState("");
  const [customQty, setCustomQty] = useState(1);
  const [customUnit, setCustomUnit] = useState("pcs");
  const [customTargetPrice, setCustomTargetPrice] = useState("");
  const [customNotes, setCustomNotes] = useState("");
  const [customImageUrl, setCustomImageUrl] = useState("");
  const [uploadingCustomImg, setUploadingCustomImg] = useState(false);

  // List filter & expanded read-only view
  const [listFilter, setListFilter] = useState<"ALL" | "DRAFT" | "EDITABLE" | "LOCKED">("ALL");
  const [expandedId, setExpandedId] = useState<number | null>(null);

  // Feedback state
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    if (user) {
      setContactName((prev) => prev || user.name || "");
      setContactEmail((prev) => prev || user.email || "");
      setContactPhone((prev) => prev || user.phone || "");
    }
  }, [user]);

  useEffect(() => {
    if (initialCatalog && initialCatalog.length > 0) {
      setCatalog(initialCatalog);
    }
  }, [initialCatalog]);

  // Load live catalog + live services + supplier's RFQs
  useEffect(() => {
    let active = true;
    const loadAll = async () => {
      setLoadingData(true);
      try {
        const [catList, svcList, reqList] = await Promise.all([
          initialCatalog && initialCatalog.length > 0
            ? Promise.resolve(initialCatalog)
            : fetchLiveCatalog().catch(() => [] as CatalogSummaryItem[]),
          fetchServiceCatalog().catch(() => [] as ServiceDefinitionRecord[]),
          isLoggedIn ? fetchMySourcingRequests().catch(() => [] as SourcingRequestRecord[]) : Promise.resolve([]),
        ]);

        if (!active) return;
        setCatalog(catList);

        const mappedServices: PickerServiceOption[] =
          svcList.length > 0
            ? svcList.map((svc, idx) => ({
                serviceId: String(svc.id || svc.slug),
                slug: svc.slug,
                title: svc.title,
                category: svc.category || "GENERAL",
                categoryLabel: formatServiceCategoryLabel(svc.category),
                image: pickServiceFallbackImage(idx, svc.title, svc.category || ""),
                durationLabel: svc.estimatedDurationLabel || "Scheduled",
              }))
            : BUNDLED_SERVICE_MEDIA.map((svc, idx) => ({
                serviceId: `svc-${idx + 1}`,
                slug: `service-${idx + 1}`,
                title: svc.title,
                category: "TRADE",
                categoryLabel: "Commercial & Trade",
                image: svc.image,
                durationLabel: "Custom scope",
              }));

        setServiceOptions(mappedServices);
        setMyRequests(reqList);
        onRequestsChange?.(reqList);
      } finally {
        if (active) setLoadingData(false);
      }
    };
    void loadAll();
    return () => {
      active = false;
    };
  }, [isLoggedIn]); // eslint-disable-line react-hooks/exhaustive-deps

  const filteredCatalog = useMemo(() => {
    const q = productQuery.trim().toLowerCase();
    const list = q
      ? catalog.filter(
          (p) =>
            p.name.toLowerCase().includes(q) ||
            p.sku.toLowerCase().includes(q) ||
            p.category.toLowerCase().includes(q) ||
            p.brand.toLowerCase().includes(q)
        )
      : catalog;
    return list.slice(0, 12);
  }, [catalog, productQuery]);

  const serviceListSuggestions = useMemo(
    () => filterSimpleServiceList(serviceOptions, serviceQuery),
    [serviceOptions, serviceQuery]
  );

  const filteredServices = useMemo(() => {
    const q = serviceQuery.trim().toLowerCase();
    const list = q
      ? serviceOptions.filter(
          (s) =>
            matchesCompactServiceQuery(s, q) ||
            s.categoryLabel.toLowerCase().includes(q)
        )
      : serviceOptions;
    return list.slice(0, 12);
  }, [serviceOptions, serviceQuery]);

  const filteredMyRequests = useMemo(() => {
    return myRequests.filter((req) => {
      const editCheck = canSupplierEditSourcingRequest(req, false);
      if (listFilter === "DRAFT") return req.status === "DRAFT";
      if (listFilter === "EDITABLE") return editCheck.allowed;
      if (listFilter === "LOCKED") return !editCheck.allowed || req.editLocked || Boolean(req.adminViewedAt);
      return true;
    });
  }, [myRequests, listFilter]);

  const toggleLinkProduct = (product: CatalogSummaryItem) => {
    setLinkedProducts((prev) => {
      const exists = prev.some((p) => p.productId === product.id);
      if (exists) return prev.filter((p) => p.productId !== product.id);
      return [
        ...prev,
        {
          productId: product.id,
          sku: product.sku,
          name: product.name,
          category: product.category,
          image: sanitizeImageForApi(product.image),
          unitPriceDisplay: product.priceDisplay,
          quantity: 1,
          notes: "",
        },
      ];
    });
  };

  const toggleRequestService = (svc: PickerServiceOption) => {
    setRequestedServices((prev) => {
      const exists = prev.some((s) => s.serviceId === svc.serviceId);
      if (exists) return prev.filter((s) => s.serviceId !== svc.serviceId);
      return [
        ...prev,
        {
          serviceId: svc.serviceId,
          slug: svc.slug,
          title: svc.title,
          category: svc.categoryLabel,
          image: sanitizeImageForApi(svc.image),
          quantity: 1,
          preferredDate: requiredByDate || "",
          notes: "",
        },
      ];
    });
  };

  const handleUploadCustomImage = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!isLoggedIn) {
      setErrorMsg("Please sign in to upload requirement images.");
      return;
    }
    setUploadingCustomImg(true);
    setErrorMsg("");
    try {
      const url = await uploadSupplierRequirementImage(file);
      setCustomImageUrl(url);
      setNotice("Requirement image uploaded securely.");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Unable to upload image.");
    } finally {
      setUploadingCustomImg(false);
      e.target.value = "";
    }
  };

  const handleAddCustomRequirement = () => {
    if (customTitle.trim().length < 2) {
      setErrorMsg("Enter a title (at least 2 characters) for the custom requirement.");
      return;
    }
    if (customImageUrl.trim() && !isSafeReferenceUrl(customImageUrl.trim())) {
      setErrorMsg("Image URL must start with https://, http://, or /");
      return;
    }
    setErrorMsg("");
    const newItem: CustomRequirementRfqItem = {
      id: `cust-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: customTitle.trim(),
      specification: customSpec.trim(),
      quantity: Math.max(1, Number(customQty) || 1),
      unit: customUnit.trim() || "pcs",
      targetPriceUsd: customTargetPrice.trim() ? Number(customTargetPrice) : null,
      imageUrl: sanitizeImageForApi(customImageUrl.trim()),
      notes: customNotes.trim(),
    };
    setCustomRequirements((prev) => [...prev, newItem]);
    setCustomTitle("");
    setCustomSpec("");
    setCustomQty(1);
    setCustomUnit("pcs");
    setCustomTargetPrice("");
    setCustomNotes("");
    setCustomImageUrl("");
  };

  const resetComposer = () => {
    setEditingRecord(null);
    setRequestType("TRADE_BULK_RFQ");
    setTitle("");
    setProjectSite("");
    setRequiredByDate("");
    setCurrency("USD");
    setNotes("");
    setLinkedProducts([]);
    setRequestedServices([]);
    setCustomRequirements([]);
    setErrorMsg("");
  };

  const startEditingRecord = (record: SourcingRequestRecord) => {
    const check = canSupplierEditSourcingRequest(record, false);
    if (!check.allowed) {
      setErrorMsg(check.reason);
      return;
    }
    setEditingRecord(record);
    setRequestType(record.requestType);
    setTitle(record.title);
    setContactName(record.contactName || user?.name || "");
    setContactEmail(record.contactEmail || user?.email || "");
    setContactPhone(record.contactPhone || user?.phone || "");
    setProjectSite(record.projectSite || "");
    setRequiredByDate(record.requiredByDate || "");
    setCurrency(
      (["USD", "LKR", "EUR", "GBP", "AED"].includes(record.currency)
        ? record.currency
        : "USD") as "USD" | "LKR" | "EUR" | "GBP" | "AED"
    );
    setNotes(typeof record.details?.notes === "string" ? record.details.notes : "");
    setLinkedProducts(record.linkedProducts || []);
    setRequestedServices(record.requestedServices || []);
    setCustomRequirements(record.customRequirements || []);
    setNotice("");
    setErrorMsg("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSaveOrSubmit = async (targetStatus: "DRAFT" | "SUBMITTED") => {
    setNotice("");
    setErrorMsg("");

    if (!isLoggedIn) {
      setErrorMsg("Sign in to your supplier account to save or submit RFQs & quotations.");
      return;
    }
    if (title.trim().length < 2) {
      setErrorMsg("Enter a project or RFQ title before saving.");
      return;
    }
    if (!contactName.trim() || !contactEmail.trim()) {
      setErrorMsg("Contact name and email are required.");
      return;
    }
    if (
      linkedProducts.length === 0 &&
      requestedServices.length === 0 &&
      customRequirements.length === 0
    ) {
      setErrorMsg("Add at least one linked product, requested service, or custom requirement.");
      return;
    }

    // Build synchronized BOQ summary rows so downstream quoting tools see every item cleanly
    const derivedBoq = [
      ...linkedProducts.map((p, i) => ({
        lineNo: i + 1,
        sku: p.sku,
        description: `[Product] ${p.name}`,
        zone: p.category || "Catalog",
        unit: "pcs",
        quantity: p.quantity,
        notes: p.notes || "",
      })),
      ...requestedServices.map((s, i) => ({
        lineNo: linkedProducts.length + i + 1,
        sku: s.slug || s.serviceId,
        description: `[Service] ${s.title}`,
        zone: s.category || "Service",
        unit: "svc",
        quantity: s.quantity,
        notes: [s.preferredDate ? `Date: ${s.preferredDate}` : "", s.notes || ""].filter(Boolean).join(" · "),
      })),
      ...customRequirements.map((c, i) => ({
        lineNo: linkedProducts.length + requestedServices.length + i + 1,
        sku: "CUSTOM",
        description: `[Custom] ${c.title}${c.specification ? ` — ${c.specification}` : ""}`,
        zone: "Custom",
        unit: c.unit || "pcs",
        quantity: c.quantity,
        targetUnitPriceUsd: c.targetPriceUsd ?? null,
        notes: c.notes || "",
      })),
    ];

    setBusy(true);
    try {
      if (editingRecord) {
        const updated = await updateSourcingRequest(editingRecord.referenceCode, {
          requestType,
          title: title.trim(),
          contactName: contactName.trim(),
          contactEmail: contactEmail.trim(),
          contactPhone: contactPhone.trim(),
          projectSite: projectSite.trim(),
          requiredByDate,
          currency,
          boqItems: derivedBoq,
          linkedProducts,
          requestedServices,
          customRequirements,
          notes: notes.trim(),
          status: targetStatus,
        });
        setMyRequests((prev) => {
          const next = prev.map((r) => (r.id === updated.id ? updated : r));
          onRequestsChange?.(next);
          return next;
        });
        setNotice(
          targetStatus === "DRAFT"
            ? `Draft ${updated.referenceCode} updated. You can continue editing before submitting.`
            : `RFQ ${updated.referenceCode} saved & submitted. You can re-edit until an authorized admin views it.`
        );
        resetComposer();
      } else {
        const created = await createSourcingRequest({
          requestType,
          title: title.trim(),
          contactName: contactName.trim(),
          contactEmail: contactEmail.trim(),
          contactPhone: contactPhone.trim(),
          projectSite: projectSite.trim(),
          requiredByDate,
          currency,
          boqItems: derivedBoq,
          linkedProducts,
          requestedServices,
          customRequirements,
          details: { notes: notes.trim() },
          status: targetStatus,
        });
        setMyRequests((prev) => {
          const next = [created, ...prev];
          onRequestsChange?.(next);
          return next;
        });
        setNotice(
          targetStatus === "DRAFT"
            ? `Draft ${created.referenceCode} saved to your Supplier Portal. Edit anytime before submitting.`
            : `RFQ ${created.referenceCode} submitted! You can still re-edit until an authorized admin views it.`
        );
        resetComposer();
      }
    } catch (err) {
      // Refresh list on 409 lock errors so UI immediately reflects admin-viewed lock state
      if (isLoggedIn) {
        fetchMySourcingRequests()
          .then((fresh) => {
            setMyRequests(fresh);
            onRequestsChange?.(fresh);
          })
          .catch(() => null);
      }
      setErrorMsg(err instanceof Error ? err.message : "Unable to save RFQ.");
    } finally {
      setBusy(false);
    }
  };

  const totalAttachedCount =
    linkedProducts.length + requestedServices.length + customRequirements.length;

  return (
    <div className="space-y-6">
      {/* Sign-in gate when unauthenticated */}
      {!isLoggedIn && (
        <div className="rounded-2xl bg-[#0c3c4b] text-white p-5 flex flex-wrap items-center justify-between gap-4 shadow-sm">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-sm font-bold">
              <Lock className="w-4 h-4 text-[#00A88F]" aria-hidden="true" />
              <span>Sign in to your supplier account to submit &amp; manage RFQs</span>
            </div>
            <p className="m-0 text-xs text-slate-200">
              Link catalog products, request services, attach custom requirements with images, edit drafts, and re-edit submissions until reviewed by an admin.
            </p>
          </div>
          <Link
            to="/profile-login?next=/suppliers/rfq"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full !bg-[#00A88F] hover:!bg-[#008f7a] !text-white text-xs font-bold no-underline whitespace-nowrap shrink-0 transition-colors"
          >
            Sign In to Supplier Account
          </Link>
        </div>
      )}

      {notice && (
        <div
          role="status"
          className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm flex items-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
          <span>{notice}</span>
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-center gap-2"
        >
          <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0" aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* ===================================================================== */}
      {/* 1. SUPPLIER RFQ & QUOTATION COMPOSER                                  */}
      {/* ===================================================================== */}
      <section
        aria-label="Supplier RFQ and Quotation Composer"
        className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#0c3c4b] text-white flex items-center justify-center shrink-0">
              <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <h2 className="m-0 text-base font-bold text-slate-900">
                {editingRecord
                  ? editingRecord.status === "DRAFT"
                    ? `Editing Draft · ${editingRecord.referenceCode}`
                    : `Re-Editing Submitted RFQ · ${editingRecord.referenceCode}`
                  : embeddedInPortal
                  ? "New RFQ & Quotation"
                  : "RFQ & Quotation Builder"}
              </h2>
              <p className="m-0 text-xs text-slate-500">
                Link products, request services &amp; add custom requirements with images — editable until viewed by admin.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {editingRecord && (
              <button
                type="button"
                onClick={resetComposer}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white border border-slate-300 text-slate-700 hover:text-slate-900 text-xs font-semibold cursor-pointer"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
                Cancel Edit
              </button>
            )}
            <label className="sr-only" htmlFor="rfq-type-select">
              Request type
            </label>
            <select
              id="rfq-type-select"
              value={requestType}
              onChange={(e) => setRequestType(e.target.value as SourcingRequestType)}
              className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold bg-white text-slate-800"
            >
              <option value="TRADE_BULK_RFQ">Trade &amp; Bulk RFQ</option>
              <option value="BOQ_REQUEST">Itemized BOQ Quotation</option>
              <option value="B2B_REPEAT_PROCUREMENT">Repeat Procurement</option>
              <option value="SPECIAL_ORDER">Special Order Quotation</option>
            </select>
          </div>
        </div>

        <div className="p-6 space-y-6">
          {/* Core Metadata Inputs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <label className="lg:col-span-2 block space-y-1">
              <span className="text-xs font-semibold text-slate-700">RFQ / Quotation Title *</span>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Colombo Resort Lounge Furniture & Fit-Out"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:border-[#0c3c4b] focus:outline-none text-sm"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700">Contact Name *</span>
              <input
                type="text"
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                placeholder="Full name"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:border-[#0c3c4b] focus:outline-none text-sm"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700">Contact Email *</span>
              <input
                type="email"
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                placeholder="supplier@company.com"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:border-[#0c3c4b] focus:outline-none text-sm"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700">Project Site / Location</span>
              <input
                type="text"
                value={projectSite}
                onChange={(e) => setProjectSite(e.target.value)}
                placeholder="City or site address"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:border-[#0c3c4b] focus:outline-none text-sm"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700">Target Delivery Date</span>
              <input
                type="date"
                value={requiredByDate}
                onChange={(e) => setRequiredByDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:border-[#0c3c4b] focus:outline-none text-sm"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700">Phone</span>
              <input
                type="tel"
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                placeholder="+94..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:border-[#0c3c4b] focus:outline-none text-sm"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700">Currency</span>
              <select
                value={currency}
                onChange={(e) =>
                  setCurrency(e.target.value as "USD" | "LKR" | "EUR" | "GBP" | "AED")
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm"
              >
                <option value="USD">USD</option>
                <option value="LKR">LKR</option>
                <option value="EUR">EUR</option>
                <option value="GBP">GBP</option>
                <option value="AED">AED</option>
              </select>
            </label>
          </div>

          {/* 3-Tab Visual Picker Bar */}
          <div className="space-y-4">
            <div
              role="tablist"
              aria-label="RFQ item categories"
              className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3"
            >
              {(
                [
                  ["products", `Link Products (${linkedProducts.length})`, Package],
                  ["services", `Request Services (${requestedServices.length})`, Wrench],
                  ["custom", `Custom Requirements (${customRequirements.length})`, Sparkles],
                ] as const
              ).map(([tabKey, label, Icon]) => {
                const active = activeBuilderTab === tabKey;
                return (
                  <button
                    key={tabKey}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveBuilderTab(tabKey)}
                    className={`no-btn-fx inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-bold border cursor-pointer ${
                      active
                        ? "bg-[#0c3c4b] text-white border-[#0c3c4b] shadow-sm"
                        : "bg-white text-slate-700 border-slate-200 hover:border-[#0c3c4b]/50"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>

            {/* TAB A: LINK CATALOG PRODUCTS WITH IMAGES */}
            {activeBuilderTab === "products" && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="relative flex-1 min-w-[220px] max-w-md">
                    <Search
                      className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      value={productQuery}
                      onChange={(e) => setProductQuery(e.target.value)}
                      placeholder="Search products by name, SKU, or category..."
                      aria-label="Search catalog products to link"
                      className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs focus:border-[#0c3c4b] focus:outline-none"
                    />
                  </div>
                  <span className="text-xs font-medium text-slate-500">
                    {linkedProducts.length} linked
                  </span>
                </div>

                {loadingData ? (
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                    {Array.from({ length: 4 }).map((_, i) => (
                      <div key={i} className="h-44 rounded-xl bg-slate-100 animate-pulse" />
                    ))}
                  </div>
                ) : filteredCatalog.length === 0 ? (
                  <p className="text-xs text-slate-500 m-0 py-4">No matching catalog products.</p>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                    {filteredCatalog.map((item, idx) => {
                      const isLinked = linkedProducts.some((p) => p.productId === item.id);
                      return (
                        <article
                          key={item.id}
                          className={`rounded-xl border overflow-hidden transition-all flex flex-col ${
                            isLinked
                              ? "border-[#00A88F] ring-2 ring-[#00A88F]/20 bg-emerald-50/30"
                              : "border-slate-200 bg-white hover:border-slate-300"
                          }`}
                        >
                          <div className="aspect-[4/3] bg-slate-100 overflow-hidden relative">
                            <img
                              src={safeDisplayImg(item.image, idx)}
                              alt={item.name}
                              loading="lazy"
                              className="w-full h-full object-cover"
                            />
                            <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-slate-900/75 text-white text-[10px] font-mono">
                              {item.sku}
                            </span>
                          </div>
                          <div className="p-2.5 flex-1 flex flex-col justify-between gap-2">
                            <div>
                              <div className="text-xs font-bold text-slate-900 line-clamp-1">
                                {item.name}
                              </div>
                              <div className="text-[11px] text-slate-500 flex items-center justify-between gap-1 mt-0.5">
                                <span className="truncate capitalize">{item.category}</span>
                                <span className="font-semibold text-[#0c3c4b] shrink-0">
                                  {item.priceDisplay}
                                </span>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => toggleLinkProduct(item)}
                              aria-label={isLinked ? `Unlink ${item.name}` : `Link ${item.name}`}
                              className={`w-full py-1.5 px-2.5 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1 border-0 cursor-pointer transition-colors ${
                                isLinked
                                  ? "bg-[#00A88F] text-white hover:bg-[#008f7a]"
                                  : "bg-slate-100 text-slate-800 hover:bg-[#0c3c4b] hover:text-white"
                              }`}
                            >
                              {isLinked ? (
                                <>
                                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                  Linked
                                </>
                              ) : (
                                <>
                                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                                  Link Product
                                </>
                              )}
                            </button>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}

                {/* Linked Products Selected Tray */}
                {linkedProducts.length > 0 && (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-3.5 space-y-2.5">
                    <div className="text-xs font-bold text-slate-800">
                      Attached Products ({linkedProducts.length})
                    </div>
                    <div className="space-y-2">
                      {linkedProducts.map((p, idx) => (
                        <div
                          key={p.productId}
                          className="flex flex-wrap sm:flex-nowrap items-center gap-3 p-2.5 rounded-xl bg-white border border-slate-200"
                        >
                          <img
                            src={safeDisplayImg(p.image, idx)}
                            alt={p.name}
                            className="w-12 h-12 rounded-lg object-cover shrink-0 border border-slate-200"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-bold text-slate-900 truncate">{p.name}</div>
                            <div className="text-[11px] text-slate-500 font-mono">
                              {p.sku} · {p.unitPriceDisplay}
                            </div>
                          </div>
                          <label className="flex items-center gap-1.5 text-xs">
                            <span className="text-slate-500 font-medium">Qty</span>
                            <input
                              type="number"
                              min={1}
                              max={100000}
                              value={p.quantity}
                              onChange={(e) =>
                                setLinkedProducts((prev) =>
                                  prev.map((item) =>
                                    item.productId === p.productId
                                      ? { ...item, quantity: Math.max(1, Number(e.target.value) || 1) }
                                      : item
                                  )
                                )
                              }
                              className="w-16 px-2 py-1 rounded-lg border border-slate-300 text-xs font-semibold"
                            />
                          </label>
                          <input
                            type="text"
                            value={p.notes || ""}
                            placeholder="Finish / line note"
                            aria-label={`Notes for ${p.name}`}
                            onChange={(e) =>
                              setLinkedProducts((prev) =>
                                prev.map((item) =>
                                  item.productId === p.productId
                                    ? { ...item, notes: e.target.value }
                                    : item
                                )
                              )
                            }
                            className="flex-1 min-w-[140px] px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setLinkedProducts((prev) =>
                                prev.filter((item) => item.productId !== p.productId)
                              )
                            }
                            aria-label={`Remove ${p.name}`}
                            className="p-1.5 text-slate-400 hover:text-rose-600 bg-transparent border-0 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* TAB B: REQUEST SERVICES WITH IMAGES */}
            {activeBuilderTab === "services" && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div ref={serviceSearchRef} className="relative flex-1 min-w-[220px] max-w-md z-20">
                    <Search
                      className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      type="text"
                      role="combobox"
                      aria-autocomplete="list"
                      aria-expanded={serviceListOpen}
                      aria-controls="rfq-service-search-listbox"
                      value={serviceQuery}
                      onFocus={() => setServiceListOpen(true)}
                      onClick={() => setServiceListOpen(true)}
                      onChange={(e) => {
                        setServiceQuery(e.target.value);
                        setServiceListOpen(true);
                      }}
                      placeholder="Search service..."
                      aria-label="Search services to request"
                      className="w-full pl-9 pr-14 py-2 rounded-xl border border-slate-200 text-xs focus:border-[#0c3c4b] focus:outline-none bg-white"
                    />
                    <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-0.5">
                      {serviceQuery && (
                        <button
                          type="button"
                          aria-label="Clear service search"
                          onClick={() => setServiceQuery("")}
                          className="p-1 text-slate-400 hover:text-slate-700 bg-transparent border-0 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      )}
                      <button
                        type="button"
                        aria-label={serviceListOpen ? "Hide services" : "Show services"}
                        onClick={() => setServiceListOpen((open) => !open)}
                        className="p-1 text-slate-500 hover:text-slate-900 bg-transparent border-0 cursor-pointer"
                      >
                        <ChevronDown
                          className={`w-3.5 h-3.5 transition-transform ${serviceListOpen ? "rotate-180" : ""}`}
                          aria-hidden="true"
                        />
                      </button>
                    </div>

                    {serviceListOpen && (
                      <div
                        id="rfq-service-search-listbox"
                        role="listbox"
                        aria-label="Select a service"
                        className="absolute left-0 right-0 top-full mt-1 z-30 bg-white border border-slate-200 rounded-xl shadow-lg max-h-60 overflow-y-auto py-1"
                      >
                        {serviceQuery.trim() && (
                          <button
                            type="button"
                            role="option"
                            aria-selected={false}
                            onClick={() => {
                              setServiceQuery("");
                              setServiceListOpen(false);
                            }}
                            className="w-full px-3 py-1.5 text-left text-xs text-slate-500 hover:bg-slate-100 hover:text-slate-900 bg-white border-0 border-b border-slate-100 cursor-pointer"
                          >
                            All Services
                          </button>
                        )}
                        {serviceListSuggestions.length === 0 ? (
                          <div className="px-3 py-2 text-xs text-slate-500">No services found</div>
                        ) : (
                          serviceListSuggestions.map((svc) => {
                            const label = getCompactServiceLabel(svc.title);
                            const isSelected =
                              serviceQuery.trim().toLowerCase() === label.toLowerCase() ||
                              serviceQuery.trim().toLowerCase() === svc.title.toLowerCase();
                            return (
                              <button
                                key={svc.serviceId}
                                type="button"
                                role="option"
                                aria-selected={isSelected}
                                onClick={() => {
                                  setServiceQuery(label);
                                  setServiceListOpen(false);
                                }}
                                className={`w-full px-3 py-1.5 text-left text-xs border-0 flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                                  isSelected
                                    ? "bg-slate-100 text-slate-950 font-semibold"
                                    : "bg-white text-slate-800 font-medium hover:bg-slate-100"
                                }`}
                              >
                                <span className="truncate">{label}</span>
                                {isSelected && <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
                              </button>
                            );
                          })
                        )}
                      </div>
                    )}
                  </div>
                  <span className="text-xs font-medium text-slate-500">
                    {requestedServices.length} requested
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                  {filteredServices.map((svc, idx) => {
                    const isAdded = requestedServices.some((s) => s.serviceId === svc.serviceId);
                    return (
                      <article
                        key={svc.serviceId}
                        className={`rounded-xl border overflow-hidden transition-all flex flex-col ${
                          isAdded
                            ? "border-[#00A88F] ring-2 ring-[#00A88F]/20 bg-emerald-50/30"
                            : "border-slate-200 bg-white hover:border-slate-300"
                        }`}
                      >
                        <div className="aspect-[4/3] bg-slate-100 overflow-hidden relative">
                          <img
                            src={safeDisplayImg(svc.image, idx)}
                            alt={svc.title}
                            loading="lazy"
                            className="w-full h-full object-cover"
                          />
                          <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-slate-900/75 text-white text-[10px] font-semibold">
                            {svc.categoryLabel}
                          </span>
                        </div>
                        <div className="p-2.5 flex-1 flex flex-col justify-between gap-2">
                          <div>
                            <div className="text-xs font-bold text-slate-900 line-clamp-2">
                              {svc.title}
                            </div>
                            <div className="text-[11px] text-slate-500 mt-0.5">{svc.durationLabel}</div>
                          </div>
                          <button
                            type="button"
                            onClick={() => toggleRequestService(svc)}
                            aria-label={isAdded ? `Remove ${svc.title}` : `Request ${svc.title}`}
                            className={`w-full py-1.5 px-2.5 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1 border-0 cursor-pointer transition-colors ${
                              isAdded
                                ? "bg-[#00A88F] text-white hover:bg-[#008f7a]"
                                : "bg-slate-100 text-slate-800 hover:bg-[#0c3c4b] hover:text-white"
                            }`}
                          >
                            {isAdded ? (
                              <>
                                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                Added
                              </>
                            ) : (
                              <>
                                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                                Request Service
                              </>
                            )}
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>

                {/* Selected Services Tray */}
                {requestedServices.length > 0 && (
                  <div className="rounded-xl border border-sky-200 bg-sky-50/40 p-3.5 space-y-2.5">
                    <div className="text-xs font-bold text-slate-800">
                      Requested Services ({requestedServices.length})
                    </div>
                    <div className="space-y-2">
                      {requestedServices.map((s, idx) => (
                        <div
                          key={s.serviceId}
                          className="flex flex-wrap sm:flex-nowrap items-center gap-3 p-2.5 rounded-xl bg-white border border-slate-200"
                        >
                          <img
                            src={safeDisplayImg(s.image, idx)}
                            alt={s.title}
                            className="w-12 h-12 rounded-lg object-cover shrink-0 border border-slate-200"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-bold text-slate-900 truncate">{s.title}</div>
                            <div className="text-[11px] text-slate-500">{s.category}</div>
                          </div>
                          <label className="flex items-center gap-1 text-xs">
                            <span className="text-slate-500">Units</span>
                            <input
                              type="number"
                              min={1}
                              max={1000}
                              value={s.quantity}
                              onChange={(e) =>
                                setRequestedServices((prev) =>
                                  prev.map((item) =>
                                    item.serviceId === s.serviceId
                                      ? { ...item, quantity: Math.max(1, Number(e.target.value) || 1) }
                                      : item
                                  )
                                )
                              }
                              className="w-14 px-2 py-1 rounded-lg border border-slate-300 text-xs font-semibold"
                            />
                          </label>
                          <input
                            type="date"
                            value={s.preferredDate || ""}
                            aria-label={`Preferred date for ${s.title}`}
                            onChange={(e) =>
                              setRequestedServices((prev) =>
                                prev.map((item) =>
                                  item.serviceId === s.serviceId
                                    ? { ...item, preferredDate: e.target.value }
                                    : item
                                )
                              )
                            }
                            className="px-2 py-1 rounded-lg border border-slate-300 text-xs"
                          />
                          <input
                            type="text"
                            value={s.notes || ""}
                            placeholder="Scope note"
                            aria-label={`Scope notes for ${s.title}`}
                            onChange={(e) =>
                              setRequestedServices((prev) =>
                                prev.map((item) =>
                                  item.serviceId === s.serviceId
                                    ? { ...item, notes: e.target.value }
                                    : item
                                )
                              )
                            }
                            className="flex-1 min-w-[130px] px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setRequestedServices((prev) =>
                                prev.filter((item) => item.serviceId !== s.serviceId)
                              )
                            }
                            aria-label={`Remove service ${s.title}`}
                            className="p-1.5 text-slate-400 hover:text-rose-600 bg-transparent border-0 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* TAB C: CUSTOM REQUIREMENTS WITH IMAGE UPLOAD */}
            {activeBuilderTab === "custom" && (
              <div className="space-y-4">
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <label className="lg:col-span-2 block space-y-1">
                      <span className="text-xs font-semibold text-slate-700">
                        Custom Requirement Title *
                      </span>
                      <input
                        type="text"
                        value={customTitle}
                        onChange={(e) => setCustomTitle(e.target.value)}
                        placeholder="e.g. Custom Fluted Oak Reception Counter"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs font-semibold text-slate-700">Quantity &amp; Unit</span>
                      <div className="flex gap-1.5">
                        <input
                          type="number"
                          min={1}
                          value={customQty}
                          onChange={(e) => setCustomQty(Math.max(1, Number(e.target.value) || 1))}
                          className="w-20 px-2.5 py-2 rounded-xl border border-slate-300 bg-white text-xs"
                        />
                        <input
                          type="text"
                          value={customUnit}
                          onChange={(e) => setCustomUnit(e.target.value)}
                          placeholder="pcs"
                          className="flex-1 px-2.5 py-2 rounded-xl border border-slate-300 bg-white text-xs"
                        />
                      </div>
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs font-semibold text-slate-700">
                        Target Rate ({currency})
                      </span>
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        value={customTargetPrice}
                        onChange={(e) => setCustomTargetPrice(e.target.value)}
                        placeholder="Optional"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
                      />
                    </label>
                    <label className="lg:col-span-2 block space-y-1">
                      <span className="text-xs font-semibold text-slate-700">
                        Specifications / Dimensions / Material
                      </span>
                      <input
                        type="text"
                        value={customSpec}
                        onChange={(e) => setCustomSpec(e.target.value)}
                        placeholder="e.g. 2800 x 850 x 1050 mm, brushed brass plinth"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
                      />
                    </label>
                    <label className="lg:col-span-2 block space-y-1">
                      <span className="text-xs font-semibold text-slate-700">Notes</span>
                      <input
                        type="text"
                        value={customNotes}
                        onChange={(e) => setCustomNotes(e.target.value)}
                        placeholder="Delivery phase, finish reference, or sample match"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
                      />
                    </label>
                  </div>

                  {/* Image Upload / Preview Row */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-300 hover:border-[#0c3c4b] text-xs font-bold text-slate-800 cursor-pointer">
                        <Upload className="w-3.5 h-3.5 text-[#0c3c4b]" aria-hidden="true" />
                        <span>{uploadingCustomImg ? "Uploading..." : "Upload Reference Image"}</span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          disabled={uploadingCustomImg || !isLoggedIn}
                          onChange={(e) => void handleUploadCustomImage(e)}
                          className="hidden"
                        />
                      </label>
                      <input
                        type="url"
                        value={customImageUrl}
                        onChange={(e) => setCustomImageUrl(e.target.value)}
                        placeholder="Or paste safe image URL (https://... or /...)"
                        aria-label="Custom requirement image URL"
                        className="w-64 px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs"
                      />
                      {customImageUrl && isSafeReferenceUrl(customImageUrl) && (
                        <img
                          src={customImageUrl}
                          alt="Requirement preview"
                          className="w-10 h-10 rounded-lg object-cover border border-slate-300"
                        />
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={handleAddCustomRequirement}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0c3c4b] hover:bg-[#092d38] text-white text-xs font-bold border-0 cursor-pointer"
                    >
                      <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
                      Add Custom Requirement
                    </button>
                  </div>
                </div>

                {/* Attached Custom Requirements Cards */}
                {customRequirements.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {customRequirements.map((item, idx) => (
                      <div
                        key={item.id}
                        className="rounded-xl border border-slate-200 bg-white overflow-hidden flex flex-col"
                      >
                        <div className="aspect-[16/9] bg-slate-100 relative overflow-hidden">
                          <img
                            src={safeDisplayImg(item.imageUrl, idx + 4)}
                            alt={item.title}
                            className="w-full h-full object-cover"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setCustomRequirements((prev) => prev.filter((c) => c.id !== item.id))
                            }
                            aria-label={`Remove custom requirement ${item.title}`}
                            className="absolute top-2 right-2 w-7 h-7 rounded-full bg-slate-900/75 hover:bg-rose-600 text-white flex items-center justify-center border-0 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                        <div className="p-3 space-y-1 text-xs">
                          <div className="font-bold text-slate-900">{item.title}</div>
                          {item.specification && (
                            <div className="text-slate-600 line-clamp-2">{item.specification}</div>
                          )}
                          <div className="flex items-center justify-between pt-1 text-[11px] font-semibold text-[#0c3c4b]">
                            <span>
                              Qty: {item.quantity} {item.unit}
                            </span>
                            {item.targetPriceUsd != null && (
                              <span>
                                Target: {currency} {item.targetPriceUsd.toLocaleString()}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* General Notes + Live Summary + Save Draft / Submit Buttons */}
          <div className="pt-4 border-t border-slate-200 space-y-4">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700">
                Quotation Terms / Delivery Notes (optional)
              </span>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Payment terms, phasing, installation access, or quote validity notes..."
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs focus:border-[#0c3c4b] focus:outline-none"
              />
            </label>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-600">
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 text-slate-800">
                  <Layers className="w-3.5 h-3.5 text-[#0c3c4b]" aria-hidden="true" />
                  {totalAttachedCount} item{totalAttachedCount === 1 ? "" : "s"} attached
                </span>
                <span>
                  {linkedProducts.length} products · {requestedServices.length} services ·{" "}
                  {customRequirements.length} custom
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  disabled={busy || !isLoggedIn}
                  onClick={() => void handleSaveOrSubmit("DRAFT")}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white border border-slate-300 hover:border-[#0c3c4b] disabled:opacity-50 text-slate-800 text-xs font-bold cursor-pointer transition-colors"
                >
                  <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                  {editingRecord ? "Save as Draft" : "Save Draft"}
                </button>
                <button
                  type="button"
                  disabled={busy || !isLoggedIn}
                  onClick={() => void handleSaveOrSubmit("SUBMITTED")}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#00A88F] hover:bg-[#008f7a] disabled:opacity-50 text-white text-xs font-bold border-0 cursor-pointer transition-colors shadow-sm"
                >
                  <Send className="w-3.5 h-3.5" aria-hidden="true" />
                  {busy
                    ? "Saving..."
                    : editingRecord
                    ? editingRecord.status === "SUBMITTED"
                      ? "Save Re-Edited RFQ"
                      : "Submit Draft RFQ"
                    : "Submit RFQ & Quotation"}
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* 2. MY PORTAL RFQs & QUOTATIONS LIST (ALL LOADED WITH IMAGES)          */}
      {/* ===================================================================== */}
      <section aria-label="My Supplier RFQs and Quotations" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="m-0 text-base font-bold text-slate-900">
              My RFQs &amp; Quotations ({myRequests.length})
            </h3>
            <p className="m-0 text-xs text-slate-500">
              Edit drafts or re-edit submitted RFQs anytime until an authorized admin opens them.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ["ALL", "All"],
                ["DRAFT", "Drafts"],
                ["EDITABLE", "Editable"],
                ["LOCKED", "Admin Locked"],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setListFilter(k)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold border cursor-pointer transition-colors ${
                  listFilter === k
                    ? "bg-[#0c3c4b] text-white border-[#0c3c4b]"
                    : "bg-white text-slate-600 border-slate-200 hover:border-slate-300"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {!isLoggedIn ? (
          <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center text-xs text-slate-500">
            Sign in to view your saved drafts and submitted RFQs with linked product, service, and custom images.
          </div>
        ) : filteredMyRequests.length === 0 ? (
          <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center text-xs text-slate-500">
            No RFQs in this view yet. Link products, services, or custom requirements above to create one.
          </div>
        ) : (
          <div className="space-y-4">
            {filteredMyRequests.map((req) => {
              const editCheck = canSupplierEditSourcingRequest(req, false);
              const counts = countSourcingAttachmentItems(req);
              const isExpanded = expandedId === req.id;
              const isLockedByAdmin = Boolean(req.adminViewedAt || req.editLocked);

              return (
                <article
                  key={req.id}
                  data-testid={`supplier-rfq-card-${req.referenceCode}`}
                  className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden"
                >
                  {/* Card Top Bar */}
                  <div className="p-4 sm:p-5 flex flex-wrap items-start justify-between gap-3 border-b border-slate-100">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-bold text-[#0c3c4b]">
                          {req.referenceCode}
                        </span>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                            req.status === "DRAFT"
                              ? "bg-amber-50 text-amber-800 border-amber-200"
                              : req.status === "SUBMITTED"
                              ? "bg-sky-50 text-sky-800 border-sky-200"
                              : "bg-emerald-50 text-emerald-800 border-emerald-200"
                          }`}
                        >
                          {formatSourcingStatusLabel(req.status)}
                        </span>

                        {isLockedByAdmin ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-800 border border-rose-200">
                            <Lock className="w-3 h-3" aria-hidden="true" />
                            Locked · Viewed by Admin
                          </span>
                        ) : editCheck.allowed ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                            <Unlock className="w-3 h-3" aria-hidden="true" />
                            Editable
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700 border border-slate-200">
                            <Lock className="w-3 h-3" aria-hidden="true" />
                            Locked
                          </span>
                        )}
                      </div>

                      <h4 className="m-0 text-sm sm:text-base font-bold text-slate-900">
                        {req.title}
                      </h4>
                      <div className="text-[11px] text-slate-500 flex flex-wrap gap-x-3 gap-y-0.5">
                        {req.projectSite && <span>Site: {req.projectSite}</span>}
                        {req.requiredByDate && <span>Target: {req.requiredByDate}</span>}
                        <span>
                          {counts.products} products · {counts.services} services · {counts.custom}{" "}
                          custom
                        </span>
                        {req.adminViewedAt && (
                          <span className="text-rose-700 font-semibold">
                            Viewed {new Date(req.adminViewedAt).toLocaleString()}
                            {req.adminViewedByEmail ? ` by ${req.adminViewedByEmail}` : ""}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Action Buttons */}
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {editCheck.allowed ? (
                        <button
                          type="button"
                          onClick={() => startEditingRecord(req)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0c3c4b] hover:bg-[#092d38] text-white text-xs font-bold border-0 cursor-pointer transition-colors"
                        >
                          <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                          {req.status === "DRAFT" ? "Edit Draft" : "Re-Edit"}
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled
                          title={editCheck.reason}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 text-slate-400 text-xs font-bold border border-slate-200 cursor-not-allowed"
                        >
                          <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                          Editing Locked
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => setExpandedId(isExpanded ? null : req.id)}
                        className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-white border border-slate-200 hover:border-slate-300 text-slate-700 text-xs font-semibold cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                        {isExpanded ? "Hide Details" : "Details"}
                      </button>
                    </div>
                  </div>

                  {/* Loaded Visual Media Strip — ALL Products, Services & Custom Requirements WITH Images */}
                  <div className="p-4 sm:p-5 space-y-3 bg-slate-50/40">
                    {req.linkedProducts.length === 0 &&
                    req.requestedServices.length === 0 &&
                    req.customRequirements.length === 0 ? (
                      <div className="text-xs text-slate-500">
                        {req.boqItems.length} BOQ line item{req.boqItems.length === 1 ? "" : "s"} attached.
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                        {req.linkedProducts.map((p, idx) => (
                          <div
                            key={`p-${p.productId}-${idx}`}
                            className="flex items-center gap-3 p-2.5 rounded-xl bg-white border border-slate-200"
                          >
                            <img
                              src={safeDisplayImg(p.image, idx)}
                              alt={p.name}
                              loading="lazy"
                              className="w-14 h-14 rounded-lg object-cover shrink-0 border border-slate-200"
                            />
                            <div className="min-w-0 flex-1">
                              <span className="inline-block px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 text-[10px] font-bold uppercase">
                                Product
                              </span>
                              <div className="text-xs font-bold text-slate-900 truncate mt-0.5">
                                {p.name}
                              </div>
                              <div className="text-[11px] text-slate-500 truncate">
                                Qty {p.quantity} · {p.sku}
                              </div>
                            </div>
                          </div>
                        ))}

                        {req.requestedServices.map((s, idx) => (
                          <div
                            key={`s-${s.serviceId}-${idx}`}
                            className="flex items-center gap-3 p-2.5 rounded-xl bg-white border border-slate-200"
                          >
                            <img
                              src={safeDisplayImg(s.image, idx + 2)}
                              alt={s.title}
                              loading="lazy"
                              className="w-14 h-14 rounded-lg object-cover shrink-0 border border-slate-200"
                            />
                            <div className="min-w-0 flex-1">
                              <span className="inline-block px-1.5 py-0.5 rounded bg-sky-50 text-sky-800 text-[10px] font-bold uppercase">
                                Service
                              </span>
                              <div className="text-xs font-bold text-slate-900 truncate mt-0.5">
                                {s.title}
                              </div>
                              <div className="text-[11px] text-slate-500 truncate">
                                Units {s.quantity}
                                {s.preferredDate ? ` · ${s.preferredDate}` : ""}
                              </div>
                            </div>
                          </div>
                        ))}

                        {req.customRequirements.map((c, idx) => (
                          <div
                            key={`c-${c.id}-${idx}`}
                            className="flex items-center gap-3 p-2.5 rounded-xl bg-white border border-slate-200"
                          >
                            <img
                              src={safeDisplayImg(c.imageUrl, idx + 5)}
                              alt={c.title}
                              loading="lazy"
                              className="w-14 h-14 rounded-lg object-cover shrink-0 border border-slate-200"
                            />
                            <div className="min-w-0 flex-1">
                              <span className="inline-block px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 text-[10px] font-bold uppercase">
                                Custom
                              </span>
                              <div className="text-xs font-bold text-slate-900 truncate mt-0.5">
                                {c.title}
                              </div>
                              <div className="text-[11px] text-slate-500 truncate">
                                {c.quantity} {c.unit}
                                {c.targetPriceUsd != null
                                  ? ` · ${req.currency} ${c.targetPriceUsd.toLocaleString()}`
                                  : ""}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Expanded Read-Only Details */}
                    {isExpanded && (
                      <div className="mt-3 pt-3 border-t border-slate-200 text-xs space-y-2 text-slate-700">
                        <div>
                          <strong>Contact:</strong> {req.contactName} ({req.contactEmail}
                          {req.contactPhone ? ` · ${req.contactPhone}` : ""})
                        </div>
                        {typeof req.details?.notes === "string" && req.details.notes && (
                          <div>
                            <strong>Notes:</strong> {req.details.notes}
                          </div>
                        )}
                        <div>
                          <strong>Next Step:</strong> {req.nextAction}
                        </div>
                        {isLockedByAdmin && (
                          <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 font-medium">
                            This RFQ was viewed by an authorized administrator (
                            {req.adminViewedByEmail || "staff"}) on{" "}
                            {req.adminViewedAt ? new Date(req.adminViewedAt).toLocaleString() : "record"} and is permanently locked from further edits.
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
