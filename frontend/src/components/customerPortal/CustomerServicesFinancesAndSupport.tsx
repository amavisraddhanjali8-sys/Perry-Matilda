import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { App as AntdApp, Button, Input, Modal, Rate, Select, Switch, Tag, Upload } from "antd";
import {
  BellOutlined,
  CustomerServiceOutlined,
  DollarOutlined,
  HeartOutlined,
  PlusOutlined,
  ToolOutlined,
  UploadOutlined,
} from "@ant-design/icons";
import AxiosConfig from "../../Context/AxiosConfig";
import { formatLkr, LKR_RATE_PER_USD } from "../../../../shared/currencyHelpers";
import {
  SUPPORTIVE_SERVICE_CATEGORIES,
  type CustomerAssetRecord,
  type CustomerComplaintRecord,
  type ProductAlertSubscriptionRecord,
  type ServiceBookingRecord,
  type SparePartRecord,
  type SupportiveServiceCategoryCode,
} from "../../../../shared/lifecycleCrmHelpers";

interface EnterpriseOrderSummary {
  id: number;
  orderCode: string;
  status: string;
  createdAt: string;
  financials: {
    totalOrderAmount: number;
    amountPaid: number;
    balanceDue: number;
    paymentState: string;
    paymentPlanType: string;
  };
  delivery?: {
    trackingCode?: string;
    carrierName?: string;
    estimatedDeliveryDate?: string;
    deliveryStatus?: string;
  };
}

interface NotificationPrefs {
  emailTransactional: boolean;
  emailMarketing: boolean;
  whatsappTransactional: boolean;
  whatsappMarketing: boolean;
  smsTransactional: boolean;
  smsMarketing: boolean;
}

interface ProductSummary {
  DesignID?: string | number;
  Design_Name: string;
  Design_Image?: string[];
  price?: number;
  stockStatus?: string;
}

interface Props {
  activeSection: "payments" | "services" | "saved" | "support";
  enterpriseOrders: EnterpriseOrderSummary[];
  outstandingBalance: number;
  customizationProjects: Array<{ id: number; projectTitle: string; projectReferenceNumber?: string; interiorStyle?: string; materialBrand?: string; colorCode?: string; status?: string }>;
  assets: CustomerAssetRecord[];
  serviceBookings: ServiceBookingRecord[];
  spareParts: SparePartRecord[];
  savedDesigns: Array<{ id: string; productId: string; productName: string; coverImage?: string; savedAt: string }>;
  productAlerts: ProductAlertSubscriptionRecord[];
  recommendations: ProductSummary[];
  complaints: CustomerComplaintRecord[];
  prefs: NotificationPrefs | null;
  onRefresh: () => Promise<void>;
}

export default function CustomerServicesFinancesAndSupport({
  activeSection,
  enterpriseOrders,
  outstandingBalance,
  customizationProjects,
  assets,
  serviceBookings,
  spareParts,
  savedDesigns,
  productAlerts,
  recommendations,
  complaints,
  prefs,
  onRefresh,
}: Props) {
  const { message } = AntdApp.useApp();
  const navigate = useNavigate();

  // Service booking state
  const [selectedCategory, setSelectedCategory] = useState<SupportiveServiceCategoryCode>("INSTALLATION");
  const [selectedAssetId, setSelectedAssetId] = useState<number | undefined>(undefined);
  const [isExternalProduct, setIsExternalProduct] = useState(false);
  const [productNameInput, setProductNameInput] = useState("");
  const [serviceLocation, setServiceLocation] = useState("");
  const [preferredDate, setPreferredDate] = useState("");
  const [preferredTimeWindow, setPreferredTimeWindow] = useState("09:00 - 12:00");
  const [serviceDesc, setServiceDesc] = useState("");
  const [servicePhotos, setServicePhotos] = useState<string[]>([]);
  const [bookingService, setBookingService] = useState(false);

  // Complaint state
  const [complaintModalOpen, setComplaintModalOpen] = useState(false);
  const [compSubject, setCompSubject] = useState("");
  const [compRelatedType, setCompRelatedType] = useState<CustomerComplaintRecord["relatedType"]>("GENERAL");
  const [compRelatedRef, setCompRelatedRef] = useState("");
  const [compDesc, setCompDesc] = useState("");
  const [submittingComp, setSubmittingComp] = useState(false);

  const handleUploadPhoto = async (file: File) => {
    const fd = new FormData();
    fd.append("file", file);
    try {
      const res = await AxiosConfig.post("/api/upload", fd);
      const url = res.data?.secure_url || res.data?.url;
      if (url) setServicePhotos((prev) => [...prev, url]);
    } catch {
      message.error("Photo upload failed");
    }
    return false;
  };

  const handleCreateServiceBooking = async () => {
    const chosenAsset = assets.find((a) => a.id === selectedAssetId);
    const resolvedProductName = chosenAsset ? chosenAsset.productName : productNameInput.trim();
    if (!resolvedProductName || !serviceLocation.trim() || !preferredDate) {
      message.warning("Please enter product name, service location, and preferred date.");
      return;
    }
    setBookingService(true);
    try {
      await AxiosConfig.post("/api/v1/lifecycle/services/bookings", {
        assetId: chosenAsset?.id ?? null,
        isExternalProduct: chosenAsset ? chosenAsset.ownershipSource === "EXTERNAL_REGISTRATION" : isExternalProduct,
        productName: resolvedProductName,
        serviceCategory: selectedCategory,
        description: serviceDesc.trim() || `Requested ${selectedCategory} service`,
        photoUrls: servicePhotos,
        serviceLocation: serviceLocation.trim(),
        preferredDate,
        preferredTimeWindow,
      });
      message.success("Service booking created with instant quotation.");
      setProductNameInput("");
      setServiceDesc("");
      setServicePhotos([]);
      await onRefresh();
    } catch {
      message.error("Could not book service.");
    } finally {
      setBookingService(false);
    }
  };

  const handleAcceptBookingQuote = async (bookingId: number) => {
    try {
      await AxiosConfig.patch(`/api/v1/lifecycle/services/bookings/${bookingId}`, { quoteStatus: "ACCEPTED" });
      message.success("Service quotation accepted.");
      await onRefresh();
    } catch {
      message.error("Failed to accept quotation.");
    }
  };

  const handleRateBooking = async (bookingId: number, rating: number) => {
    try {
      await AxiosConfig.patch(`/api/v1/lifecycle/services/bookings/${bookingId}`, { customerRating: rating });
      message.success("Thank you for rating your technician!");
      await onRefresh();
    } catch {
      message.error("Failed to submit rating.");
    }
  };

  const handleSaveAlert = async (product: ProductSummary, alertType: "PRICE_DROP" | "BACK_IN_STOCK") => {
    try {
      await AxiosConfig.post("/api/v1/lifecycle/marketing/alerts", {
        productId: String(product.DesignID || product.Design_Name),
        productName: product.Design_Name,
        alertType,
        targetPrice: product.price ? Math.round(Number(product.price) * 0.9) : null,
      });
      message.success(`${alertType === "PRICE_DROP" ? "Price Drop" : "Back-in-Stock"} alert enabled.`);
      await onRefresh();
    } catch {
      message.error("Could not save alert.");
    }
  };

  const handleSaveDesign = async (product: ProductSummary) => {
    try {
      await AxiosConfig.post("/api/v1/lifecycle/portal/saved-designs", {
        productId: String(product.DesignID || product.Design_Name),
        productName: product.Design_Name,
        coverImage: product.Design_Image?.[0] || "",
      });
      message.success("Added to Saved Designs.");
      await onRefresh();
    } catch {
      message.error("Could not save design.");
    }
  };

  const handleCreateComplaint = async () => {
    if (!compSubject.trim() || !compDesc.trim()) {
      message.warning("Please provide subject and details.");
      return;
    }
    setSubmittingComp(true);
    try {
      await AxiosConfig.post("/api/v1/lifecycle/complaints", {
        subject: compSubject.trim(),
        relatedType: compRelatedType,
        relatedRef: compRelatedRef.trim(),
        description: compDesc.trim(),
      });
      message.success("Support complaint logged with SLA response target.");
      setComplaintModalOpen(false);
      setCompSubject("");
      setCompDesc("");
      setCompRelatedRef("");
      await onRefresh();
    } catch {
      message.error("Could not submit complaint.");
    } finally {
      setSubmittingComp(false);
    }
  };

  const handleCsatRate = async (complaintId: number, score: number) => {
    try {
      await AxiosConfig.patch(`/api/v1/lifecycle/complaints/${complaintId}`, { satisfactionScore: score });
      message.success("Satisfaction score saved.");
      await onRefresh();
    } catch {
      message.error("Could not update rating.");
    }
  };

  const handleTogglePref = async (key: keyof NotificationPrefs, val: boolean) => {
    try {
      await AxiosConfig.put("/api/v1/lifecycle/comms/preferences", { [key]: val });
      message.success("Communication preferences updated.");
      await onRefresh();
    } catch {
      message.error("Could not update preferences.");
    }
  };

  if (activeSection === "payments") {
    return (
      <div className="pt-4 space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50">
            <div className="text-xs font-semibold text-slate-500 flex items-center justify-between">
              <span>Outstanding Balance</span>
              <DollarOutlined />
            </div>
            <div className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">{formatLkr(outstandingBalance)}</div>
            <div className="text-[11px] text-slate-500 mt-0.5">Across orders &amp; milestone schedules</div>
          </div>
          <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50">
            <div className="text-xs font-semibold text-slate-500">Enterprise Orders</div>
            <div className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">{enterpriseOrders.length}</div>
            <div className="text-[11px] text-slate-500 mt-0.5">Tracked with fabrication &amp; delivery milestones</div>
          </div>
          <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50">
            <div className="text-xs font-semibold text-slate-500">Customization Projects</div>
            <div className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">{customizationProjects.length}</div>
            <div className="text-[11px] text-slate-500 mt-0.5">Custom finishes &amp; architectural dimensions</div>
          </div>
        </div>

        <div className="space-y-3">
          <h3 className="text-sm font-bold text-slate-900 m-0">Payments, Balances &amp; Delivery Tracking</h3>
          {enterpriseOrders.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-2xl">
              No milestone-billed enterprise orders on record yet. Visit Checkout or Request Quotation to initiate an order.
            </div>
          ) : (
            enterpriseOrders.map((eo) => (
              <div key={eo.id} className="border border-slate-200 rounded-2xl p-4 bg-white space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm text-slate-900">{eo.orderCode}</span>
                    <Tag color="blue" className="border-0 rounded-full text-[11px]">{eo.status}</Tag>
                    <Tag color={eo.financials.balanceDue <= 0 ? "success" : "gold"} className="border-0 rounded-full text-[11px]">
                      {eo.financials.paymentState}
                    </Tag>
                  </div>
                  <div className="text-xs font-bold text-[#22577A] tabular-nums">
                    Paid {formatLkr(eo.financials.amountPaid)} / {formatLkr(eo.financials.totalOrderAmount)} · Due {formatLkr(eo.financials.balanceDue)}
                  </div>
                </div>
                {eo.delivery && (
                  <div className="text-xs text-slate-600 bg-slate-50 rounded-xl px-3 py-2">
                    Delivery Tracking: <strong>{eo.delivery.deliveryStatus || "Scheduled"}</strong>
                    {eo.delivery.trackingCode ? ` · Tracking ${eo.delivery.trackingCode}` : ""}
                    {eo.delivery.estimatedDeliveryDate ? ` · ETA ${eo.delivery.estimatedDeliveryDate}` : ""}
                  </div>
                )}
              </div>
            ))
          )}
        </div>

        {customizationProjects.length > 0 && (
          <div className="space-y-3">
            <h3 className="text-sm font-bold text-slate-900 m-0">Active Customization Projects</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {customizationProjects.map((cp) => (
                <div key={cp.id} className="border border-slate-200 rounded-2xl p-4 bg-white">
                  <div className="font-bold text-xs text-[#22577A]">{cp.projectReferenceNumber || `PRJ-${cp.id}`}</div>
                  <div className="font-bold text-sm text-slate-900 mt-0.5">{cp.projectTitle}</div>
                  <div className="text-xs text-slate-500 mt-1">
                    {[cp.interiorStyle, cp.materialBrand, cp.colorCode].filter(Boolean).join(" · ")}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  if (activeSection === "services") {
    return (
      <div className="pt-4 space-y-6">
        <div>
          <h2 className="text-base font-bold text-slate-900 m-0">Supportive Services Catalogue (14 Categories) &amp; Repair Booking</h2>
          <p className="text-xs text-slate-500 m-0 mt-0.5">
            Book certified technicians for Innovista installations or eligible externally purchased furniture &amp; architectural fixtures.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
          {SUPPORTIVE_SERVICE_CATEGORIES.map((cat) => (
            <button
              key={cat.code}
              type="button"
              onClick={() => setSelectedCategory(cat.code)}
              className={`text-left p-2.5 rounded-xl border text-xs transition-all cursor-pointer ${
                selectedCategory === cat.code
                  ? "bg-sky-50 border-[#22577A] text-[#22577A] font-bold"
                  : "bg-white border-slate-200 text-slate-700 hover:border-slate-300"
              }`}
            >
              <div className="truncate">{cat.name}</div>
              <div className="text-[10px] opacity-75 mt-0.5">From {formatLkr(Math.round(cat.basePrice * LKR_RATE_PER_USD))}</div>
            </button>
          ))}
        </div>

        {/* Service Booking Form */}
        <div className="border border-slate-200 rounded-2xl p-5 bg-slate-50/70 space-y-3">
          <div className="font-bold text-sm text-slate-900 flex items-center gap-2">
            <ToolOutlined className="text-[#22577A]" />
            Book {SUPPORTIVE_SERVICE_CATEGORIES.find((c) => c.code === selectedCategory)?.name}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">Select Registered Product (optional)</label>
              <Select
                allowClear
                placeholder="Choose owned product or type below"
                className="w-full"
                value={selectedAssetId}
                onChange={(val) => setSelectedAssetId(val)}
                options={assets.map((a) => ({ label: `${a.assetTag} — ${a.productName}`, value: a.id }))}
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">Or External / Custom Product Name *</label>
              <Input
                disabled={Boolean(selectedAssetId)}
                value={productNameInput}
                onChange={(e) => setProductNameInput(e.target.value)}
                placeholder="e.g., Dining Table or Aluminium Window"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">Service Location *</label>
              <Input value={serviceLocation} onChange={(e) => setServiceLocation(e.target.value)} placeholder="Street address & city" />
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">Preferred Date *</label>
              <Input type="date" value={preferredDate} onChange={(e) => setPreferredDate(e.target.value)} />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">Preferred Time Window</label>
              <Select
                className="w-full"
                value={preferredTimeWindow}
                onChange={setPreferredTimeWindow}
                options={[
                  { label: "09:00 - 12:00 (Morning)", value: "09:00 - 12:00" },
                  { label: "13:00 - 16:00 (Afternoon)", value: "13:00 - 16:00" },
                  { label: "16:00 - 18:30 (Evening)", value: "16:00 - 18:30" },
                ]}
              />
            </div>
            <div className="flex items-center gap-2 pb-1">
              <Switch checked={isExternalProduct} onChange={setIsExternalProduct} size="small" />
              <span className="text-xs text-slate-600">Externally purchased item</span>
            </div>
          </div>
          <Input.TextArea
            rows={2}
            value={serviceDesc}
            onChange={(e) => setServiceDesc(e.target.value)}
            placeholder="Describe work required, measurements, or issue details..."
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Upload showUploadList={false} beforeUpload={handleUploadPhoto}>
                <Button icon={<UploadOutlined />} size="small">Attach Site / Product Photos</Button>
              </Upload>
              {servicePhotos.length > 0 && (
                <span className="text-xs text-emerald-600 font-semibold">{servicePhotos.length} photo(s) attached</span>
              )}
            </div>
            <Button
              type="primary"
              loading={bookingService}
              onClick={handleCreateServiceBooking}
              className="bg-[#22577A] rounded-xl text-xs font-semibold"
            >
              Submit Service Request &amp; Get Quote
            </Button>
          </div>
        </div>

        {/* Active Service Bookings */}
        <div className="space-y-3">
          <h3 className="text-sm font-bold text-slate-900 m-0">Your Service Requests &amp; Progress ({serviceBookings.length})</h3>
          {serviceBookings.map((sb) => (
            <div key={sb.id} className="border border-slate-200 rounded-2xl p-4 bg-white space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-xs text-[#22577A]">{sb.bookingNumber}</span>
                  <Tag color="blue" className="border-0 rounded-full text-[11px]">{sb.serviceCategoryLabel}</Tag>
                  <Tag color={sb.status === "COMPLETED" ? "success" : "processing"} className="border-0 rounded-full text-[11px]">{sb.status}</Tag>
                </div>
                <div className="text-xs font-bold text-slate-800">Quote: {formatLkr(sb.quotedAmount)} ({sb.quoteStatus})</div>
              </div>
              <div className="text-xs text-slate-700 font-semibold">{sb.productName} · {sb.serviceLocation} · {sb.preferredDate} ({sb.preferredTimeWindow})</div>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <span className="text-[11px] text-slate-500">
                  {sb.assignedTechnicianName ? `Assigned: ${sb.assignedTechnicianName}` : "Awaiting technician assignment"}
                </span>
                <div className="flex items-center gap-2">
                  {sb.quoteStatus === "QUOTED" && (
                    <Button size="small" type="primary" onClick={() => handleAcceptBookingQuote(sb.id)} className="bg-[#22577A] rounded-lg text-xs">
                      Accept Quote
                    </Button>
                  )}
                  {sb.status === "COMPLETED" && !sb.customerRating && (
                    <Rate onChange={(v) => handleRateBooking(sb.id, v)} className="text-sm" />
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Compatible Spare Parts Browser */}
        <div className="space-y-2 pt-2 border-t border-slate-100">
          <h3 className="text-sm font-bold text-slate-900 m-0">Compatible OEM Spare Parts Catalogue</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {spareParts.map((sp) => (
              <div key={sp.id} className="border border-slate-200 rounded-xl p-3 bg-white flex justify-between items-center gap-3 text-xs">
                <div>
                  <div className="font-bold text-slate-800">{sp.name} <span className="text-slate-400 font-normal">({sp.partSku})</span></div>
                  <div className="text-[11px] text-slate-500">Fits: {sp.compatibleModels.join(", ")} · Stock: {sp.quantityInStock}</div>
                </div>
                <div className="text-right shrink-0">
                  <div className="font-bold text-[#22577A]">{formatLkr(Math.round(sp.replacementPrice * LKR_RATE_PER_USD))}</div>
                  <div className="text-[10px] text-slate-500">
                    {sp.installationAvailable ? `+${formatLkr(Math.round(sp.installationFee * LKR_RATE_PER_USD))} install` : "Parts only"}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (activeSection === "saved") {
    return (
      <div className="pt-4 space-y-6">
        <div className="space-y-3">
          <h2 className="text-base font-bold text-slate-900 m-0 flex items-center gap-2">
            <HeartOutlined className="text-[#22577A]" /> Saved Designs ({savedDesigns.length})
          </h2>
          {savedDesigns.length === 0 ? (
            <div className="py-8 text-center border border-dashed border-slate-200 rounded-2xl text-xs text-slate-500">
              Save designs from recommendations below or while browsing the catalogue.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {savedDesigns.map((sd) => (
                <div key={sd.id} className="border border-slate-200 rounded-2xl p-3 bg-white flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-slate-800 truncate">{sd.productName}</span>
                  <Button size="small" onClick={() => navigate("/products")} className="rounded-lg text-[11px]">View</Button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-3">
          <h3 className="text-sm font-bold text-slate-900 m-0 flex items-center gap-2">
            <BellOutlined className="text-[#22577A]" /> Price &amp; Back-in-Stock Alerts ({productAlerts.length})
          </h3>
          {productAlerts.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {productAlerts.map((al) => (
                <Tag key={al.id} color="cyan" className="rounded-full px-3 py-1 border-0 text-xs">
                  {al.productName} · {al.alertType.replace(/_/g, " ")} ({al.status})
                </Tag>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-3">
          <h3 className="text-sm font-bold text-slate-900 m-0">Recommended Architectural &amp; Interior Systems</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {recommendations.map((rec, idx) => (
              <div key={String(rec.DesignID || idx)} className="border border-slate-200 rounded-2xl p-3.5 bg-white space-y-2">
                <div className="font-bold text-xs text-slate-900 truncate">{rec.Design_Name}</div>
                <div className="text-[11px] text-slate-500">
                  {rec.price ? `From ${formatLkr(rec.price)}` : "Custom BOQ"} · {rec.stockStatus || "IN_STOCK"}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <Button size="small" onClick={() => handleSaveDesign(rec)} className="rounded-lg text-[11px]">Save</Button>
                  <Button size="small" onClick={() => handleSaveAlert(rec, "PRICE_DROP")} className="rounded-lg text-[11px]">Price Alert</Button>
                  <Button size="small" onClick={() => handleSaveAlert(rec, "BACK_IN_STOCK")} className="rounded-lg text-[11px]">Stock Alert</Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // Support Tickets, Complaints & Notification Preferences
  return (
    <div className="pt-4 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-900 m-0 flex items-center gap-2">
            <CustomerServiceOutlined className="text-[#22577A]" /> Support Tickets, Complaints &amp; Service Recovery
          </h2>
          <p className="text-xs text-slate-500 m-0 mt-0.5">
            Track escalated cases with 24-hour SLA deadlines, corrective actions, and satisfaction ratings.
          </p>
        </div>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setComplaintModalOpen(true)} className="bg-[#22577A] rounded-xl text-xs font-semibold">
          Log Support Complaint
        </Button>
      </div>

      {complaints.length === 0 ? (
        <div className="py-8 text-center border border-dashed border-slate-200 rounded-2xl text-xs text-slate-500">
          No open complaints or service recovery tickets.
        </div>
      ) : (
        <div className="space-y-3">
          {complaints.map((cmp) => (
            <div key={cmp.id} className="border border-slate-200 rounded-2xl p-4 bg-white space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-xs text-slate-900">{cmp.complaintNumber}</span>
                  <Tag color={cmp.status === "RESOLVED" || cmp.status === "CLOSED" ? "success" : "warning"} className="border-0 rounded-full text-[11px]">{cmp.status}</Tag>
                  <Tag className="border-0 rounded-full bg-slate-100 text-slate-700 text-[11px]">{cmp.escalationLevel}</Tag>
                </div>
                <span className="text-[11px] text-slate-500">SLA Deadline: {new Date(cmp.responseDeadline).toLocaleDateString()}</span>
              </div>
              <div className="font-semibold text-xs text-slate-900">{cmp.subject}</div>
              <p className="text-xs text-slate-600 m-0">{cmp.description}</p>
              {cmp.correctiveAction && (
                <div className="text-xs bg-emerald-50 text-emerald-900 rounded-lg px-3 py-2">
                  <strong>Corrective Action:</strong> {cmp.correctiveAction}
                  {cmp.refundRecommended && cmp.refundAmount > 0 ? ` · Refund Approved: ${formatLkr(cmp.refundAmount)}` : ""}
                </div>
              )}
              <div className="flex items-center gap-3 pt-1">
                <span className="text-[11px] text-slate-500">Rate Recovery Satisfaction:</span>
                <Rate value={cmp.satisfactionScore || 0} onChange={(v) => handleCsatRate(cmp.id, v)} className="text-sm" />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Communication Consent & Channel Preferences */}
      {prefs && (
        <div className="border border-slate-200 rounded-2xl p-5 bg-slate-50/70 space-y-3">
          <div className="font-bold text-sm text-slate-900">Communication &amp; Marketing Consent Preferences</div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div className="bg-white rounded-xl p-3 border border-slate-200 flex items-center justify-between">
              <span>Promotional Emails</span>
              <Switch checked={prefs.emailMarketing} onChange={(v) => handleTogglePref("emailMarketing", v)} />
            </div>
            <div className="bg-white rounded-xl p-3 border border-slate-200 flex items-center justify-between">
              <span>WhatsApp Offers &amp; Reminders</span>
              <Switch checked={prefs.whatsappMarketing} onChange={(v) => handleTogglePref("whatsappMarketing", v)} />
            </div>
            <div className="bg-white rounded-xl p-3 border border-slate-200 flex items-center justify-between">
              <span>SMS Promotional Alerts</span>
              <Switch checked={prefs.smsMarketing} onChange={(v) => handleTogglePref("smsMarketing", v)} />
            </div>
          </div>
        </div>
      )}

      <Modal
        title="Log Support Complaint / Service Recovery Ticket"
        open={complaintModalOpen}
        onCancel={() => setComplaintModalOpen(false)}
        onOk={handleCreateComplaint}
        confirmLoading={submittingComp}
        okText="Submit Complaint"
        okButtonProps={{ className: "bg-[#22577A]" }}
      >
        <div className="space-y-3 pt-2">
          <div>
            <label className="text-xs font-semibold text-slate-700">Subject *</label>
            <Input value={compSubject} onChange={(e) => setCompSubject(e.target.value)} placeholder="Brief summary of the issue" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-xs font-semibold text-slate-700">Related Area</label>
              <Select
                className="w-full"
                value={compRelatedType}
                onChange={setCompRelatedType}
                options={[
                  { label: "Order", value: "ORDER" },
                  { label: "Warranty Claim", value: "WARRANTY_CLAIM" },
                  { label: "Service Booking", value: "SERVICE_BOOKING" },
                  { label: "Delivery", value: "DELIVERY" },
                  { label: "Billing", value: "BILLING" },
                  { label: "General", value: "GENERAL" },
                ]}
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-700">Reference Code (Optional)</label>
              <Input value={compRelatedRef} onChange={(e) => setCompRelatedRef(e.target.value)} placeholder="Order / Claim #" />
            </div>
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-700">Description *</label>
            <Input.TextArea rows={3} value={compDesc} onChange={(e) => setCompDesc(e.target.value)} placeholder="Please explain what happened and how we can resolve it..." />
          </div>
        </div>
      </Modal>
    </div>
  );
}
