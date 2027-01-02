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
    default: "bg-neutral-100 text-neutral-800 border-neutral-200",
    neutral: "bg-neutral-100 text-neutral-700 border-neutral-200",
    brand: "bg-[#0e4b5d]/10 text-[#0e4b5d] border-[#0e4b5d]/25",
    success: "bg-emerald-50 text-emerald-800 border-emerald-200",
    warning: "bg-amber-50 text-amber-800 border-amber-200",
    danger: "bg-rose-50 text-rose-800 border-rose-200",
    info: "bg-cyan-50 text-cyan-800 border-cyan-200",
    outline: "bg-white text-neutral-700 border-neutral-300",
  };

  const sizeStyles = {
    sm: "text-[10px] px-1.5 py-0.5",
    md: "text-[11px] px-2 py-0.5",
    lg: "text-xs px-2.5 py-1",
  }[size];

  return (
    <span
      className={`inline-flex items-center gap-1 font-bold uppercase tracking-[0.04em] rounded-none border ${variantStyles[resolvedVariant] || variantStyles.default} ${sizeStyles} ${className}`}
      {...props}
    >
      {dot && <span className="w-1.5 h-1.5 bg-current shrink-0" aria-hidden="true" />}
      {children}
    </span>
  );
}

export default Badge;
