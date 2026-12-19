import { useState, useEffect, useCallback } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import {
  FiTruck,
  FiCheckCircle,
  FiClock,
  FiMapPin,
  FiPhone,
  FiSearch,
  FiArrowRight,
  FiAlertCircle,
  FiPackage,
  FiShield,
} from "react-icons/fi";
import AxiosConfig from "../Context/AxiosConfig";
import PageMetadata from "../components/PageMetadata";
import { formatCurrencyAmount } from "../../../shared/currencyHelpers";

interface Milestone {
  id: string;
  milestoneName: string;
  status: "COMPLETED" | "IN_PROGRESS" | "PENDING";
  targetDate?: string;
  completedAt?: string;
}

interface TrackingData {
  orderNumber: string;
  orderStatus: string;
  paymentStatus?: string;
  customerName?: string;
  createdAt?: string;
  estimatedDeliveryDate?: string | null;
  currency?: string;
  balanceRemaining?: number;
  shippingAddress?: {
    address?: string;
    addressLine?: string;
    city?: string;
    postalCode?: string;
    country?: string;
  };
  items: Array<{
    productName: string;
    quantity: number;
    unitPrice: number;
    subtotal?: number;
  }>;
  totalAmount: number;
  milestones: Milestone[];
  carrier: {
    name?: string;
    driver?: string;
    vehicle?: string;
    phone?: string;
    locationLabel?: string;
  } | null;
}

export default function TrackOrder() {
  const { orderId } = useParams<{ orderId?: string }>();
  const navigate = useNavigate();
  const [searchInput, setSearchInput] = useState(orderId || "");
  const [trackingData, setTrackingData] = useState<TrackingData | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [errorKind, setErrorKind] = useState<"not_found" | "unavailable" | null>(null);

  const fetchTracking = useCallback(async (numberToQuery: string) => {
    const q = numberToQuery.trim();
    if (!q) {
      setTrackingData(null);
      setErrorMsg(null);
      setErrorKind(null);
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    setErrorKind(null);
    setTrackingData(null);

    try {
      const res = await AxiosConfig.get<{ success?: boolean; data?: TrackingData }>(
        `/api/v1/commerce/orders/track/${encodeURIComponent(q)}`
      );
      if (res.data?.data?.orderNumber) {
        setTrackingData(res.data.data);
      } else {
        setErrorKind("not_found");
        setErrorMsg(`No order was found for reference "${q}".`);
      }
    } catch (err: unknown) {
      const status = (err as { response?: { status?: number } })?.response?.status;
      if (status === 404) {
        setErrorKind("not_found");
        setErrorMsg(
          `No order was found for reference "${q}". Please double-check the order number from your receipt.`
        );
      } else {
        setErrorKind("unavailable");
        setErrorMsg(
          "Order tracking is temporarily unavailable. Please try again in a moment."
        );
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (orderId) {
      setSearchInput(orderId);
      void fetchTracking(orderId);
    } else {
      setSearchInput("");
      setTrackingData(null);
      setErrorMsg(null);
      setErrorKind(null);
    }
  }, [orderId, fetchTracking]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = searchInput.trim();
    if (!cleaned) return;
    if (cleaned !== orderId) {
      navigate(`/track-order/${encodeURIComponent(cleaned)}`);
    } else {
      void fetchTracking(cleaned);
    }
  };

  const currency = trackingData?.currency || "LKR";

  return (
    <div className="w-full min-h-screen bg-[#fafbfc] text-slate-900 pb-20">
      <PageMetadata
        title="Track Your Order – Perry Matilda"
        description="Look up your saved order status, payment state, and delivery milestones using your order reference."
        canonicalPath={orderId ? `/track-order/${orderId}` : "/track-order"}
      />

      {/* Header Banner */}
      <section className="bg-gradient-to-br from-[#0c3c4b] to-[#082a35] text-white py-10 px-4 sm:px-8">
        <div className="max-w-5xl mx-auto space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-teal-300 text-xs font-bold uppercase tracking-widest border border-white/15">
            <FiTruck />
            <span>Order Status Lookup</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight m-0">
            Track Your Order
          </h1>
          <p className="text-sm text-cyan-100/80 max-w-xl m-0">
            Enter your saved order reference (for example ORD-2026-000123) to view real-time recorded order progress, payment status, and dispatch details.
          </p>

          <form onSubmit={handleSearchSubmit} className="pt-2 max-w-xl flex gap-2">
            <div className="relative flex-1">
              <FiSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Enter your Order Reference"
                className="w-full pl-10 pr-4 py-3 rounded-xl bg-white text-slate-900 text-sm font-semibold placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#67E8F9]"
              />
            </div>
            <button
              type="submit"
              disabled={loading || !searchInput.trim()}
              className="px-6 py-3 rounded-xl bg-[#00A88F] hover:bg-[#008f7a] text-white font-bold text-sm cursor-pointer transition-colors shadow-sm disabled:opacity-50"
            >
              {loading ? "Searching..." : "Track"}
            </button>
          </form>
        </div>
      </section>

      {/* Main Content */}
      <div className="max-w-5xl mx-auto px-4 sm:px-8 py-8 space-y-8">
        {!loading && !trackingData && !errorMsg && (
          <div className="p-10 rounded-3xl bg-white border border-slate-200/80 text-center space-y-2 shadow-xs">
            <FiPackage className="text-3xl mx-auto text-slate-400" />
            <h2 className="text-base font-extrabold text-slate-900 m-0">
              Enter an order reference to begin
            </h2>
            <p className="text-xs text-slate-500 max-w-md mx-auto m-0">
              Your reference is provided on your order receipt and inside My Account → Orders.
            </p>
          </div>
        )}

        {errorMsg && (
          <div
            className={`p-5 rounded-2xl border text-sm flex items-start gap-3 ${
              errorKind === "unavailable"
                ? "bg-rose-50 border-rose-200 text-rose-900"
                : "bg-amber-50 border-amber-200 text-amber-900"
            }`}
          >
            <FiAlertCircle className="text-lg shrink-0 mt-0.5" />
            <div>
              <strong className="block">
                {errorKind === "unavailable" ? "Tracking Temporarily Unavailable" : "Order Not Found"}
              </strong>
              <span>{errorMsg}</span>
            </div>
          </div>
        )}

        {trackingData && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left 7 cols: Recorded Milestones & Carrier Details (only if present) */}
            <div className="lg:col-span-7 space-y-6">
              <div className="bg-white rounded-3xl border border-slate-200/80 p-6 sm:p-8 shadow-sm space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
                  <div>
                    <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                      Order Reference
                    </span>
                    <span className="font-mono text-lg font-extrabold text-[#0e4b5d]">
                      {trackingData.orderNumber}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-teal-50 border border-teal-200 text-teal-800 text-xs font-bold">
                      <span className="capitalize">
                        {trackingData.orderStatus.replace(/_/g, " ")}
                      </span>
                    </div>
                    {trackingData.paymentStatus && (
                      <div className="inline-flex items-center px-3 py-1.5 rounded-full bg-slate-100 border border-slate-200 text-slate-700 text-xs font-bold">
                        {trackingData.paymentStatus.replace(/_/g, " ")}
                      </div>
                    )}
                  </div>
                </div>

                {trackingData.milestones && trackingData.milestones.length > 0 ? (
                  <div className="space-y-6 relative pl-6 before:absolute before:left-2.5 before:top-3 before:bottom-3 before:w-0.5 before:bg-slate-200">
                    {trackingData.milestones.map((m, idx) => {
                      const isCompleted = m.status === "COMPLETED";
                      const isInProgress = m.status === "IN_PROGRESS";

                      return (
                        <div key={m.id || idx} className="relative flex items-start gap-4">
                          <div
                            className={`absolute -left-6 top-0.5 w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                              isCompleted
                                ? "bg-[#00A88F] text-white shadow-xs"
                                : isInProgress
                                ? "bg-[#0e4b5d] text-white ring-4 ring-[#0e4b5d]/20"
                                : "bg-slate-200 text-slate-500"
                            }`}
                          >
                            {isCompleted ? <FiCheckCircle className="text-sm" /> : idx + 1}
                          </div>

                          <div className="flex-1">
                            <h4
                              className={`text-sm font-bold m-0 ${
                                isCompleted || isInProgress ? "text-slate-900" : "text-slate-400"
                              }`}
                            >
                              {m.milestoneName}
                            </h4>
                            <p className="text-xs text-slate-500 m-0 mt-0.5">
                              {m.completedAt || m.targetDate || "Awaiting update"}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500 m-0">
                    No fulfilment milestones have been recorded for this order yet.
                  </p>
                )}

                {trackingData.estimatedDeliveryDate && (
                  <div className="p-4 rounded-2xl bg-[#f8fafc] border border-slate-100 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2 text-slate-600">
                      <FiClock className="text-[#0e4b5d] text-base" />
                      <span>Estimated Arrival:</span>
                    </div>
                    <span className="font-extrabold text-slate-900 text-sm">
                      {trackingData.estimatedDeliveryDate}
                    </span>
                  </div>
                )}
              </div>

              {trackingData.carrier && (
                <div className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-sm space-y-4">
                  <div className="flex items-center gap-2">
                    <FiTruck className="text-[#0e4b5d] text-lg" />
                    <h3 className="font-extrabold text-sm text-slate-900 m-0">
                      Assigned Dispatch Carrier
                    </h3>
                  </div>
                  <div className="flex items-center justify-between p-3.5 rounded-2xl bg-slate-50 border border-slate-100 text-xs">
                    <div>
                      <div className="font-bold text-slate-900">
                        {trackingData.carrier.driver || trackingData.carrier.name || "Assigned Courier"}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {[trackingData.carrier.name, trackingData.carrier.vehicle]
                          .filter(Boolean)
                          .join(" · ")}
                      </div>
                      {trackingData.carrier.locationLabel && (
                        <div className="text-[11px] text-teal-800 font-semibold mt-1">
                          {trackingData.carrier.locationLabel}
                        </div>
                      )}
                    </div>
                    {trackingData.carrier.phone && (
                      <a
                        href={`tel:${trackingData.carrier.phone}`}
                        className="h-9 px-4 rounded-xl bg-white border border-slate-200 hover:border-[#0e4b5d] text-slate-800 text-xs font-bold inline-flex items-center gap-1.5 no-underline"
                      >
                        <FiPhone className="text-[#0e4b5d]" />
                        <span>Call</span>
                      </a>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Right 5 cols: Order Items & Delivery Destination */}
            <div className="lg:col-span-5 space-y-6">
              {trackingData.shippingAddress && (
                <div className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-sm space-y-4">
                  <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                    <FiMapPin className="text-[#0e4b5d] text-base" />
                    <h3 className="font-extrabold text-sm text-slate-900 m-0">
                      Shipping Address
                    </h3>
                  </div>

                  <div className="text-xs text-slate-700 space-y-1">
                    {trackingData.customerName && (
                      <p className="font-bold text-slate-900 text-sm m-0">
                        {trackingData.customerName}
                      </p>
                    )}
                    {(trackingData.shippingAddress.address ||
                      trackingData.shippingAddress.addressLine) && (
                      <p className="m-0 text-slate-600">
                        {trackingData.shippingAddress.address ||
                          trackingData.shippingAddress.addressLine}
                      </p>
                    )}
                    <p className="m-0 text-slate-600">
                      {[
                        trackingData.shippingAddress.city,
                        trackingData.shippingAddress.postalCode,
                        trackingData.shippingAddress.country,
                      ]
                        .filter(Boolean)
                        .join(", ")}
                    </p>
                  </div>
                </div>
              )}

              <div className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-sm space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2">
                    <FiPackage className="text-[#0e4b5d] text-base" />
                    <h3 className="font-extrabold text-sm text-slate-900 m-0">
                      Consignment Items ({trackingData.items.length})
                    </h3>
                  </div>
                  <span className="text-xs font-bold text-slate-900 tabular-nums">
                    {formatCurrencyAmount(trackingData.totalAmount, currency, currency)}
                  </span>
                </div>

                <div className="space-y-3">
                  {trackingData.items.map((it, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between text-xs py-2 border-b border-slate-50 last:border-0"
                    >
                      <div className="space-y-0.5">
                        <p className="font-bold text-slate-900 m-0">{it.productName}</p>
                        <p className="text-[11px] text-slate-500 m-0">Qty: {it.quantity}</p>
                      </div>
                      <span className="font-extrabold text-slate-800 tabular-nums">
                        {formatCurrencyAmount(
                          it.subtotal ?? it.unitPrice * it.quantity,
                          currency,
                          currency
                        )}
                      </span>
                    </div>
                  ))}
                </div>

                {typeof trackingData.balanceRemaining === "number" && (
                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
                    <span className="text-slate-500">Balance Remaining</span>
                    <span className="font-bold text-[#0e4b5d] tabular-nums">
                      {formatCurrencyAmount(trackingData.balanceRemaining, currency, currency)}
                    </span>
                  </div>
                )}

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                  <Link
                    to="/shop"
                    className="text-xs font-bold text-[#0e4b5d] hover:underline inline-flex items-center gap-1 no-underline"
                  >
                    <span>Browse Showroom</span>
                    <FiArrowRight />
                  </Link>
                  <Link
                    to="/profile?tab=support"
                    className="text-xs font-semibold text-slate-500 hover:text-slate-800 no-underline"
                  >
                    Need Help?
                  </Link>
                </div>
              </div>

              <div className="rounded-2xl bg-teal-50/60 border border-teal-200/60 p-4 text-xs text-teal-900 space-y-1.5">
                <div className="flex items-center gap-1.5 font-bold">
                  <FiShield className="text-teal-700" />
                  <span>Perry Matilda Order Protection</span>
                </div>
                <p className="text-[11px] text-teal-800/80 m-0 leading-relaxed">
                  Only real recorded updates from your saved order appear on this page. Contact Support if you need assistance with dispatch scheduling.
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
