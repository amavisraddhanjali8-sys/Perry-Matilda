import { Check } from "lucide-react";
import type { ServiceStepDefinition } from "../../../../shared/serviceCentreHelpers";

interface ServiceProgressStepsProps {
  steps: ServiceStepDefinition[];
  currentStep: number;
  onStepSelect?: (step: number) => void;
}

export default function ServiceProgressSteps({
  steps,
  currentStep,
  onStepSelect,
}: ServiceProgressStepsProps) {
  return (
    <nav aria-label="Request progress" className="w-full">
      <ol className="grid grid-cols-1 sm:grid-cols-3 gap-3 list-none p-0 m-0">
        {steps.map((step) => {
          const isCompleted = step.step < currentStep;
          const isCurrent = step.step === currentStep;
          const canClick = Boolean(onStepSelect && step.step <= currentStep);

          return (
            <li key={step.key} className="min-w-0">
              <button
                type="button"
                disabled={!canClick}
                aria-current={isCurrent ? "step" : undefined}
                onClick={() => canClick && onStepSelect?.(step.step)}
                className={`w-full text-left flex items-start gap-3 p-3.5 rounded-2xl border transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0e4b5d] focus-visible:ring-offset-2 ${
                  isCurrent
                    ? "bg-[#0e4b5d]/5 border-[#0e4b5d] shadow-xs"
                    : isCompleted
                    ? "bg-teal-50/60 border-teal-200 hover:border-[#00A88F]"
                    : "bg-white border-slate-200 opacity-75"
                } ${canClick ? "cursor-pointer" : "cursor-default"}`}
              >
                <span
                  className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 mt-0.5 ${
                    isCurrent
                      ? "bg-[#0e4b5d] text-white"
                      : isCompleted
                      ? "bg-[#00A88F] text-white"
                      : "bg-slate-100 text-slate-500 border border-slate-200"
                  }`}
                >
                  {isCompleted ? <Check className="w-4 h-4" aria-hidden="true" /> : step.step}
                </span>
                <div className="min-w-0">
                  <div
                    className={`text-xs font-bold ${
                      isCurrent ? "text-[#0e4b5d]" : isCompleted ? "text-teal-900" : "text-slate-600"
                    }`}
                  >
                    {step.title}
                  </div>
                  <div className="text-[11px] text-slate-500 leading-snug mt-0.5">
                    {step.description}
                  </div>
                </div>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
