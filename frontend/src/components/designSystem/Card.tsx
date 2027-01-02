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
  badge,
  action,
  footer,
  className = "",
  bodyClassName = "",
}: CardProps) {
  const hasHeader = Boolean(title || badge || action);

  return (
    <div
      className={`bg-white rounded-none border border-neutral-200 overflow-hidden flex flex-col ${className}`}
    >
      {hasHeader && (
        <div className="px-4 py-3 border-b border-neutral-200 flex items-center justify-between gap-3 bg-neutral-50/60">
          <div className="min-w-0 flex items-center gap-2 flex-wrap">
            {typeof title === "string" ? (
              <h3 className="text-xs font-extrabold uppercase tracking-[0.06em] text-neutral-900 m-0">
                {title}
              </h3>
            ) : (
              title
            )}
            {badge}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </div>
      )}

      <div className={`p-4 flex-1 ${bodyClassName}`}>{children}</div>

      {footer && (
        <div className="px-4 py-2.5 bg-neutral-50 border-t border-neutral-200 flex items-center justify-between gap-3 text-xs text-neutral-600">
          {footer}
        </div>
      )}
    </div>
  );
}

export default Card;
