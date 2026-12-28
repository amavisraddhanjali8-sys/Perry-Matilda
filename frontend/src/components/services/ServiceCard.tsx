import { Link } from "react-router-dom";
import { ArrowRight, Clock, Compass, Palette, Truck, Wrench } from "lucide-react";
import {
  SERVICE_CATEGORY_META,
  formatServicePricingHint,
  type ServiceCategoryCode,
  type ServiceDefinitionRecord,
} from "../../../../shared/serviceCentreHelpers";

const CATEGORY_ICON: Record<ServiceCategoryCode, typeof Wrench> = {
  DESIGN_AND_SPACE: Compass,
  CRAFT_AND_UPHOLSTERY: Palette,
  DELIVERY_AND_INSTALL: Truck,
  REPAIR_AND_CARE: Wrench,
};

interface ServiceCardProps {
  service: ServiceDefinitionRecord;
}

export default function ServiceCard({ service }: ServiceCardProps) {
  const Icon = CATEGORY_ICON[service.category] || Wrench;
  const meta = SERVICE_CATEGORY_META[service.category];

  return (
    <article className="group bg-white rounded-2xl border border-slate-200 hover:border-[#0e4b5d]/40 hover:shadow-md transition-all p-5 flex flex-col justify-between gap-4">
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#0e4b5d]/10 text-[#0e4b5d] flex items-center justify-center shrink-0">
            <Icon className="w-5 h-5" aria-hidden="true" />
          </div>
          <span className="text-[11px] font-semibold text-teal-900 bg-teal-50 border border-teal-100 px-2.5 py-0.5 rounded-full">
            {meta?.label || service.category}
          </span>
        </div>

        <div>
          <h3 className="text-base font-bold text-slate-900 group-hover:text-[#0e4b5d] transition-colors m-0">
            {service.title}
          </h3>
          <p className="text-sm text-slate-600 leading-relaxed mt-1.5 mb-0">
            {service.summary}
          </p>
        </div>
      </div>

      <div className="pt-3 border-t border-slate-100 space-y-3">
        <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
            <span>{service.estimatedDurationLabel}</span>
          </span>
          <span className="font-semibold text-slate-800 text-right">
            {formatServicePricingHint(service)}
          </span>
        </div>

        <Link
          to={`/services/${encodeURIComponent(service.slug)}`}
          className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#0e4b5d] hover:bg-[#09323e] text-white text-xs font-bold no-underline transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0e4b5d] focus-visible:ring-offset-2"
        >
          <span>Start request</span>
          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}
