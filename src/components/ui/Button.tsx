"use client";

import * as React from "react";
import { Loader2 } from "lucide-react";

export type ButtonVariant =
  | "primary"
  | "secondary"
  | "ghost"
  | "danger"
  | "danger-ghost";

export type ButtonSize = "sm" | "md" | "lg" | "icon";

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    "bg-[var(--color-primary)] text-white hover:bg-[var(--color-primary-hover)] border border-transparent",
  secondary:
    "bg-[var(--color-surface)] text-[var(--color-ink-primary)] border border-[var(--color-border)] hover:bg-[var(--color-rail)]",
  ghost:
    "bg-transparent text-[var(--color-ink-secondary)] border border-transparent hover:bg-[var(--color-rail)] hover:text-[var(--color-ink-primary)]",
  danger:
    "bg-[var(--color-danger)] text-white hover:bg-[var(--color-danger-hover)] border border-transparent",
  "danger-ghost":
    "bg-transparent text-[var(--color-danger)] border border-transparent hover:bg-[var(--color-danger-soft)]",
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: "h-8 px-3 text-xs gap-1.5",
  md: "h-9 px-4 text-sm gap-2",
  lg: "h-10 px-5 text-sm gap-2",
  icon: "h-10 w-10 md:h-8 md:w-8 p-0 justify-center",
};

/**
 * Nut bam chuan The Quiet Study Desk:
 * ho tro day du trang thai default/hover/focus-visible/active/disabled/loading.
 */
export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  function Button(
    {
      variant = "primary",
      size = "md",
      loading = false,
      disabled,
      leftIcon,
      rightIcon,
      className = "",
      type = "button",
      children,
      ...props
    },
    ref,
  ) {
    const isDisabled = Boolean(disabled || loading);

    return (
      <button
        ref={ref}
        type={type}
        disabled={isDisabled}
        aria-busy={loading || undefined}
        className={[
          "inline-flex items-center justify-center rounded-[6px] font-semibold select-none",
          "transition-[background-color,color,border-color,transform,opacity] duration-150 [transition-timing-function:var(--ease-desk)]",
          "active:scale-[0.98]",
          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-primary)]",
          "disabled:opacity-[0.48] disabled:pointer-events-none",
          variantClasses[variant],
          sizeClasses[size],
          className,
        ]
          .filter(Boolean)
          .join(" ")}
        {...props}
      >
        {loading ? (
          <Loader2 className="h-4 w-4 animate-spin shrink-0" strokeWidth={1.5} />
        ) : (
          leftIcon && <span className="inline-flex shrink-0">{leftIcon}</span>
        )}
        {children && <span className="truncate">{children}</span>}
        {!loading && rightIcon && (
          <span className="inline-flex shrink-0">{rightIcon}</span>
        )}
      </button>
    );
  },
);
