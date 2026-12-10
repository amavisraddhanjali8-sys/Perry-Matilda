import React from "react";

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: "default" | "success" | "warning" | "danger" | "info" | "outline";
  tone?: "default" | "neutral" | "brand" | "success" | "warning" | "danger" | "info" | "outline";
  dot?: boolean;
  size?: "sm" | "md" | "lg";
  children: React.ReactNode;
}

export function Badge({
  variant = "default",
  tone,
  dot = false,
  size = "md",
  className = "",
  children,
  ...props
}: BadgeProps) {
  const resolvedVariant = tone || variant;
  const variantStyles: Record<string, string> = {
    default: "bg-slate-100 text-slate-800 border-slate-200",
    neutral: "bg-slate-100 text-slate-700 border-slate-200",
    brand: "bg-[#0e4b5d]/10 text-[#0e4b5d] border-[#0e4b5d]/25",
    success: "bg-emerald-50 text-emerald-800 border-emerald-200",
    warning: "bg-amber-50 text-amber-800 border-amber-200",
    danger: "bg-rose-50 text-rose-800 border-rose-200",
    info: "bg-cyan-50 text-cyan-800 border-cyan-200",
    outline: "bg-transparent text-slate-700 border-slate-300",
  };

  const sizeStyles = {
    sm: "text-[10px] px-2 py-0.5",
    md: "text-xs px-2.5 py-1",
    lg: "text-sm px-3 py-1.5",
  }[size];

  return (
    <span
      className={`inline-flex items-center gap-1.5 font-semibold rounded-full border ${variantStyles[resolvedVariant] || variantStyles.default} ${sizeStyles} ${className}`}
      {...props}
    >
      {dot && <span className="w-1.5 h-1.5 rounded-full bg-current shrink-0" aria-hidden="true" />}
      {children}
    </span>
  );
}

export default Badge;
