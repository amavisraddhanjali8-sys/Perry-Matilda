import React from "react";

export type ButtonVariant = "primary" | "secondary" | "danger" | "outline" | "ghost";
export type ButtonSize = "sm" | "md" | "lg";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  icon?: React.ReactNode;
  iconPosition?: "left" | "right";
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    "bg-neutral-950 hover:bg-[#0e4b5d] text-white border border-neutral-950 hover:border-[#0e4b5d]",
  secondary:
    "bg-neutral-100 hover:bg-neutral-200 text-neutral-900 border border-neutral-300",
  danger:
    "bg-rose-600 hover:bg-rose-700 text-white border border-rose-700",
  outline:
    "bg-white hover:bg-neutral-50 text-neutral-800 border border-neutral-300",
  ghost:
    "bg-transparent hover:bg-neutral-100 text-neutral-700 border border-transparent",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "px-2.5 py-1 text-[11px] gap-1.5 rounded-none",
  md: "px-3.5 py-1.5 text-xs gap-1.5 rounded-none",
  lg: "px-5 py-2 text-xs gap-2 rounded-none",
};

export function Button({
  children,
  variant = "primary",
  size = "md",
  loading = false,
  icon,
  iconPosition = "left",
  disabled,
  className = "",
  type = "button",
  ...props
}: ButtonProps) {
  const isDisabled = disabled || loading;

  return (
    <button
      type={type}
      disabled={isDisabled}
      className={`no-btn-fx inline-flex items-center justify-center font-bold uppercase tracking-[0.06em] transition-colors cursor-pointer select-none disabled:opacity-50 disabled:cursor-not-allowed ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
      {...props}
    >
      {loading ? (
        <span
          className="w-3.5 h-3.5 border-2 border-current border-t-transparent rounded-full animate-spin"
          aria-label="Loading"
        />
      ) : (
        icon && iconPosition === "left" && <span className="shrink-0">{icon}</span>
      )}
      <span>{children}</span>
      {!loading && icon && iconPosition === "right" && <span className="shrink-0">{icon}</span>}
    </button>
  );
}

export default Button;
