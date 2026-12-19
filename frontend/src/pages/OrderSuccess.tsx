import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  FiCheckCircle,
  FiTruck,
  FiShoppingBag,
  FiArrowRight,
  FiMapPin,
  FiCopy,
  FiCheck,
  FiClock,
  FiShield,
  FiAlertCircle,
  FiLoader,
} from "react-icons/fi";
import PageMetadata from "../components/PageMetadata";
import AxiosConfig from "../Context/AxiosConfig";
import { formatCurrencyAmount } from "../../../shared/currencyHelpers";

interface SavedOrderReceipt {
  orderNumber: string;
  orderStatus: string;
  paymentStatus?: string;
  paymentMethod?: string;
  customerName?: string;
  createdAt?: string;
  estimatedDeliveryDate?: string | null;
  currency?: string;
  totalAmount?: number;
  balanceRemaining?: number;
  shippingAddress?: {
    address?: string;
    addressLine?: string;
    city?: string;
    postalCode?: string;
    country?: string;
  };
  items?: Array<{
    productName: string;
    quantity: number;
    unitPrice: number;
    subtotal?: number;
  }>;
}

export default function OrderSuccess() {
  const { orderId } = useParams<{ orderId?: string }>();
  const resolvedOrderId = orderId?.trim() || "";
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(Boolean(resolvedOrderId));
  const [order, setOrder] = useState<SavedOrderReceipt | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!resolvedOrderId) {
      setLoading(false);
      setOrder(null);
      setErrorMsg("No order reference was provided.");
      return;
    }

    let cancelled = false;
    setLoading(true);
    setErrorMsg(null);

    AxiosConfig.get<{ success?: boolean; data?: SavedOrderReceipt }>(
      `/api/v1/commerce/orders/track/${encodeURIComponent(resolvedOrderId)}`
    )
      .then((res) => {
        if (cancelled) return;
        if (res.data?.data?.orderNumber) {
          setOrder(res.data.data);
        } else {
          setOrder(null);
          setErrorMsg("We could not find a saved order matching this reference.");
        }
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const status = (err as { response?: { status?: number } })?.response?.status;
        setOrder(null);
        if (status === 404) {
          setErrorMsg(`No saved order was found for reference ${resolvedOrderId}.`);
        } else {
          setErrorMsg("Unable to load your saved receipt right now. Please try again shortly.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [resolvedOrderId]);

  const handleCopyOrderNumber = () => {
    if (!order?.orderNumber) return;
    navigator.clipboard?.writeText(order.orderNumber);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const formattedAddress = order?.shippingAddress
    ? [
        order.shippingAddress.address || order.shippingAddress.addressLine,
        order.shippingAddress.city,
        order.shippingAddress.postalCode,
        order.shippingAddress.country,
      ]
        .filter(Boolean)
        .join(", ")
    : "";

  const orderCurrency = order?.currency || "LKR";

  return (
    <div className="w-full min-h-[80vh] bg-[#fafbfc] text-slate-900 py-12 px-4 sm:px-6 lg:px-8">
      <PageMetadata
        title="Order Receipt – Perry Matilda"
        description="View your saved order reference, payment status, items, and delivery tracking link."
        canonicalPath={resolvedOrderId ? `/order-success/${resolvedOrderId}` : "/order-success"}
        noIndex
      />

      <div className="max-w-2xl mx-auto bg-white rounded-3xl border border-slate-200/80 p-8 sm:p-12 shadow-sm text-center space-y-8">
        {loading && (
          <div className="py-12 space-y-3 text-slate-500">
            <FiLoader className="text-3xl mx-auto animate-spin text-[#0e4b5d]" />
            <p className="text-sm font-medium m-0">Loading saved order receipt...</p>
          </div>
        )}

        {!loading && errorMsg && (
          <div className="py-8 space-y-5">
            <div className="w-16 h-16 rounded-full bg-amber-50 border-4 border-amber-100 flex items-center justify-center mx-auto text-amber-700">
              <FiAlertCircle className="text-3xl" />
            </div>
            <div className="space-y-2">
              <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight m-0">
                Receipt Not Found
              </h1>
              <p className="text-sm text-slate-600 max-w-md mx-auto m-0">{errorMsg}</p>
            </div>
            <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
              <Link
                to="/track-order"
                className="px-6 py-3 rounded-xl bg-[#0e4b5d] text-white font-bold text-sm inline-flex items-center justify-center gap-2 no-underline"
              >
                <FiTruck />
                <span>Track an Order</span>
              </Link>
              <Link
                to="/shop"
                className="px-6 py-3 rounded-xl border border-slate-200 text-slate-800 font-bold text-sm inline-flex items-center justify-center gap-2 no-underline"
              >
                <FiShoppingBag />
                <span>Return to Shop</span>
              </Link>
            </div>
          </div>
        )}

        {!loading && order && (
          <>
            <div className="w-20 h-20 rounded-full bg-teal-50 border-4 border-teal-100 flex items-center justify-center mx-auto text-[#00A88F] shadow-sm">
              <FiCheckCircle className="text-4xl" />
            </div>

            <div className="space-y-2">
              <span className="text-xs font-bold uppercase tracking-widest text-[#0e4b5d]">
                Order Saved
              </span>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight m-0">
                Thank You for Your Order
              </h1>
              <p className="text-sm text-slate-500 max-w-md mx-auto leading-relaxed m-0">
                Your order reference has been saved with Perry Matilda. Keep the number below to check live status updates at any time.
              </p>
            </div>

            <div className="inline-flex items-center gap-3 px-5 py-3 rounded-2xl bg-slate-50 border border-slate-200 text-sm font-semibold text-slate-800">
              <span className="text-slate-500 text-xs uppercase font-bold tracking-wider">
                Order Number:
              </span>
              <span className="font-mono font-extrabold text-[#0e4b5d] text-base">
                {order.orderNumber}
              </span>
              <button
                type="button"
                onClick={handleCopyOrderNumber}
                className="text-slate-400 hover:text-slate-700 cursor-pointer p-1 rounded-md border-0 bg-transparent"
                title="Copy Order Reference"
              >
                {copied ? <FiCheck className="text-emerald-600" /> : <FiCopy />}
              </button>
            </div>

            <div className="rounded-2xl bg-[#f8fafc] border border-slate-100 p-5 text-left space-y-3 text-xs sm:text-sm">
              <div className="flex items-center justify-between pb-3 border-b border-slate-200/60">
                <div className="flex items-center gap-2 text-slate-700">
                  <FiShield className="text-[#0e4b5d]" />
                  <span className="font-semibold">Payment Status:</span>
                </div>
                <span className="font-bold text-slate-900">
                  {(order.paymentStatus || "UNPAID").replace(/_/g, " ")}
                  {order.paymentMethod ? ` (${order.paymentMethod.replace(/_/g, " ")})` : ""}
                </span>
              </div>

              <div className="flex items-center justify-between pb-3 border-b border-slate-200/60">
                <div className="flex items-center gap-2 text-slate-700">
                  <FiClock className="text-[#0e4b5d]" />
                  <span className="font-semibold">Order Status:</span>
                </div>
                <span className="font-bold text-slate-900">
                  {order.orderStatus.replace(/_/g, " ")}
                </span>
              </div>

              {order.estimatedDeliveryDate && (
                <div className="flex items-center justify-between pb-3 border-b border-slate-200/60">
                  <span className="font-semibold text-slate-700">Estimated Delivery:</span>
                  <span className="font-bold text-slate-900">{order.estimatedDeliveryDate}</span>
                </div>
              )}

              {formattedAddress && (
                <div className="flex items-start justify-between gap-4 pb-3 border-b border-slate-200/60">
                  <div className="flex items-center gap-2 text-slate-700 shrink-0">
                    <FiMapPin className="text-[#0e4b5d]" />
                    <span className="font-semibold">Destination:</span>
                  </div>
                  <span className="text-slate-600 text-right text-xs">{formattedAddress}</span>
                </div>
              )}

              {order.items && order.items.length > 0 && (
                <div className="space-y-2 pb-3 border-b border-slate-200/60">
                  <span className="font-semibold text-slate-700 block">Items:</span>
                  {order.items.map((item, idx) => (
                    <div key={idx} className="flex justify-between text-xs text-slate-700">
                      <span>
                        {item.productName} × {item.quantity}
                      </span>
                      <span className="font-semibold tabular-nums">
                        {formatCurrencyAmount(
                          item.subtotal ?? item.unitPrice * item.quantity,
                          orderCurrency,
                          orderCurrency
                        )}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex items-center justify-between pt-1">
                <span className="font-bold text-slate-900">Order Total:</span>
                <span className="font-extrabold text-[#0e4b5d] tabular-nums">
                  {formatCurrencyAmount(order.totalAmount ?? 0, orderCurrency, orderCurrency)}
                </span>
              </div>
              {typeof order.balanceRemaining === "number" && (
                <div className="flex items-center justify-between text-xs text-slate-600">
                  <span>Balance Remaining:</span>
                  <span className="font-bold tabular-nums">
                    {formatCurrencyAmount(order.balanceRemaining, orderCurrency, orderCurrency)}
                  </span>
                </div>
              )}
            </div>

            <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
              <Link
                to={`/track-order/${encodeURIComponent(order.orderNumber)}`}
                className="px-7 py-3.5 rounded-xl bg-[#0e4b5d] hover:bg-[#09323e] text-white font-bold text-sm inline-flex items-center justify-center gap-2 no-underline transition-colors shadow-sm"
              >
                <FiTruck />
                <span>Track Your Order</span>
                <FiArrowRight />
              </Link>
              <Link
                to="/shop"
                className="px-7 py-3.5 rounded-xl border border-slate-200 hover:border-slate-300 bg-white text-slate-800 font-bold text-sm inline-flex items-center justify-center gap-2 no-underline transition-colors"
              >
                <FiShoppingBag />
                <span>Continue Shopping</span>
              </Link>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
