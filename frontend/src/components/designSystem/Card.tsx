import React from "react";

export interface CardProps {
  children: React.ReactNode;
  title?: string | React.ReactNode;
  subtitle?: string | React.ReactNode;
  badge?: React.ReactNode;
  action?: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
  bodyClassName?: string;
}

export function Card({
  children,
  title,
  subtitle,
  badge,
  action,
  footer,
  className = "",
  bodyClassName = "",
}: CardProps) {
  const hasHeader = Boolean(title || subtitle || badge || action);

  return (
    <div
      className={`bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden flex flex-col ${className}`}
    >
      {hasHeader && (
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              {typeof title === "string" ? (
                <h3 className="text-base font-semibold text-slate-900 tracking-tight">{title}</h3>
              ) : (
                title
              )}
              {badge}
            </div>
            {subtitle && (
              <p className="text-xs text-slate-500 mt-0.5 tracking-normal">
                {subtitle}
              </p>
            )}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </div>
      )}

      <div className={`p-5 flex-1 ${bodyClassName}`}>{children}</div>

      {footer && (
        <div className="px-5 py-3 bg-slate-50/70 border-t border-slate-100 flex items-center justify-between gap-3 text-xs text-slate-600">
          {footer}
        </div>
      )}
    </div>
  );
}

export default Card;
