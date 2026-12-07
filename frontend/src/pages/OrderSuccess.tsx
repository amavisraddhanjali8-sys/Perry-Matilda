import { useState } from "react";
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
} from "react-icons/fi";
import PageMetadata from "../components/PageMetadata";

export default function OrderSuccess() {
  const { orderId } = useParams<{ orderId?: string }>();
  const resolvedOrderId = orderId || "TN-764512";
  const [copied, setCopied] = useState(false);

  const handleCopyOrderNumber = () => {
    navigator.clipboard?.writeText(resolvedOrderId);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="w-full min-h-[80vh] bg-[#fafbfc] text-slate-900 py-12 px-4 sm:px-6 lg:px-8">
      <PageMetadata
        title="Order Placed Successfully – Innovista & Furnish"
        description="Your order has been registered in our workshop queue. Real-time courier dispatch and fabrication milestones are ready to view."
        canonicalPath={`/order-success/${resolvedOrderId}`}
        noIndex
      />

      <div className="max-w-2xl mx-auto bg-white rounded-3xl border border-slate-200/80 p-8 sm:p-12 shadow-sm text-center space-y-8 animate-scaleUp">
        {/* Animated Checkmark Circle */}
        <div className="w-20 h-20 rounded-full bg-teal-50 border-4 border-teal-100 flex items-center justify-center mx-auto text-[#00A88F] shadow-sm">
          <FiCheckCircle className="text-4xl" />
        </div>

        <div className="space-y-2">
          <span className="text-xs font-bold uppercase tracking-widest text-[#0e4b5d]">
            Receipt Confirmed
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Order Placed Successfully!
          </h1>
          <p className="text-sm text-slate-500 max-w-md mx-auto leading-relaxed">
            Thank you for trusting Innovista &amp; Furnish. A confirmation email with fabrication timeline and digital invoice has been sent to your inbox.
          </p>
        </div>

        {/* Order Reference Pill */}
        <div className="inline-flex items-center gap-3 px-5 py-3 rounded-2xl bg-slate-50 border border-slate-200 text-sm font-semibold text-slate-800">
          <span className="text-slate-500 text-xs uppercase font-bold tracking-wider">
            Order Number:
          </span>
          <span className="font-mono font-extrabold text-[#0e4b5d] text-base">
            #{resolvedOrderId}
          </span>
          <button
            type="button"
            onClick={handleCopyOrderNumber}
            className="text-slate-400 hover:text-slate-700 cursor-pointer p-1 rounded-md"
            title="Copy Order Reference"
          >
            {copied ? <FiCheck className="text-emerald-600" /> : <FiCopy />}
          </button>
        </div>

        {/* Delivery Details Card */}
        <div className="rounded-2xl bg-[#f8fafc] border border-slate-100 p-5 text-left space-y-3 text-xs sm:text-sm">
          <div className="flex items-center justify-between pb-3 border-b border-slate-200/60">
            <div className="flex items-center gap-2 text-slate-700">
              <FiClock className="text-[#0e4b5d]" />
              <span className="font-semibold">Estimated Delivery Date:</span>
            </div>
            <span className="font-bold text-slate-900">
              {new Date(Date.now() + 4 * 86400000).toLocaleDateString("en-US", {
                month: "short",
                day: "numeric",
                year: "numeric",
              })}
            </span>
          </div>

          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-2 text-slate-700">
              <FiMapPin className="text-[#0e4b5d] shrink-0" />
              <span className="font-semibold">Destination Address:</span>
            </div>
            <span className="text-slate-600 text-right text-xs">
              12 Rue des Fleurs, Colombo 07, Western Province
            </span>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-slate-200/60">
            <div className="flex items-center gap-2 text-slate-700">
              <FiShield className="text-emerald-600" />
              <span className="font-semibold">Transit Protection:</span>
            </div>
            <span className="font-bold text-emerald-700">
              100% Comprehensive Coverage
            </span>
          </div>
        </div>

        {/* Primary CTA Buttons */}
        <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
          <Link
            to={`/track-order/${resolvedOrderId}`}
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
      </div>
    </div>
  );
}
