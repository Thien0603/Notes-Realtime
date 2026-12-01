"use client";

import * as React from "react";
import { X } from "lucide-react";
import type { TagColorToken } from "@/types/notes";

export type BadgeVariant =
  | "neutral"
  | "primary"
  | "synced"
  | "offline"
  | "danger";

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
  dot?: boolean;
  icon?: React.ReactNode;
}

const badgeVariantClasses: Record<BadgeVariant, string> = {
  neutral:
    "bg-[var(--color-rail)] text-[var(--color-ink-secondary)] border border-[var(--color-border)]",
  primary:
    "bg-[var(--color-primary-soft)] text-[var(--color-primary)] border border-transparent",
  synced:
    "bg-[var(--color-synced-soft)] text-[var(--color-synced)] border border-transparent",
  offline:
    "bg-[var(--color-offline-soft)] text-[var(--color-offline)] border border-transparent",
  danger:
    "bg-[var(--color-danger-soft)] text-[var(--color-danger)] border border-transparent",
};

const dotColorClasses: Record<BadgeVariant, string> = {
  neutral: "bg-[var(--color-ink-muted)]",
  primary: "bg-[var(--color-primary)]",
  synced: "bg-[var(--color-synced)]",
  offline: "bg-[var(--color-offline)]",
  danger: "bg-[var(--color-danger)]",
};

/**
 * Pill trang thai & nhan micro-telemetry (khong dung emoji).
 */
export function Badge({
  variant = "neutral",
  dot = false,
  icon,
  className = "",
  children,
  ...props
}: BadgeProps) {
  return (
    <span
      className={[
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold leading-none tracking-[0.02em]",
        badgeVariantClasses[variant],
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      {...props}
    >
      {dot && (
        <span
          aria-hidden="true"
          className={`h-1.5 w-1.5 rounded-full shrink-0 ${dotColorClasses[variant]}`}
        />
      )}
      {icon && <span className="inline-flex shrink-0">{icon}</span>}
      <span>{children}</span>
    </span>
  );
}

export const TAG_COLOR_TOKENS: TagColorToken[] = [
  "cobalt",
  "sage",
  "amber",
  "rose",
  "plum",
  "slate",
];

export const TAG_COLOR_LABELS: Record<TagColorToken, string> = {
  cobalt: "Xanh Cobalt",
  sage: "Xanh Lá",
  amber: "Vàng Hổ Phách",
  rose: "Hồng Trầm",
  plum: "Tím Mận",
  slate: "Xám Đá",
};

export function getTagStyle(token: TagColorToken): React.CSSProperties {
  return {
    backgroundColor: `var(--tag-${token}-bg)`,
    color: `var(--tag-${token}-text)`,
  };
}

export function getTagDotStyle(token: TagColorToken): React.CSSProperties {
  return {
    backgroundColor: `var(--tag-${token}-dot)`,
  };
}

export interface TagChipProps {
  name: string;
  colorToken?: TagColorToken;
  onClick?: (event: React.MouseEvent<HTMLButtonElement>) => void;
  onRemove?: () => void;
  active?: boolean;
  className?: string;
}

/**
 * Chip nhan da sac theo 6 cap mau WCAG AA trong DESIGN.md.
 */
export function TagChip({
  name,
  colorToken = "cobalt",
  onClick,
  onRemove,
  active = false,
  className = "",
}: TagChipProps) {
  const baseClass = [
    "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold leading-none tracking-[0.02em]",
    "transition-opacity duration-150",
    active ? "ring-1 ring-[var(--color-primary)]" : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  const content = (
    <>
      <span
        aria-hidden="true"
        className="h-1.5 w-1.5 rounded-full shrink-0"
        style={getTagDotStyle(colorToken)}
      />
      <span className="truncate max-w-[140px]">{name}</span>
    </>
  );

  if (onClick && !onRemove) {
    return (
      <button
        type="button"
        onClick={onClick}
        style={getTagStyle(colorToken)}
        className={`${baseClass} hover:opacity-85 cursor-pointer`}
      >
        {content}
      </button>
    );
  }

  return (
    <span style={getTagStyle(colorToken)} className={baseClass}>
      {onClick ? (
        <button
          type="button"
          onClick={onClick}
          className="inline-flex items-center gap-1.5 cursor-pointer hover:opacity-85"
        >
          {content}
        </button>
      ) : (
        content
      )}
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Gỡ nhãn ${name}`}
          className="ml-0.5 inline-flex h-3.5 w-3.5 items-center justify-center rounded-full opacity-75 hover:opacity-100"
        >
          <X className="h-3 w-3" strokeWidth={1.5} />
        </button>
      )}
    </span>
  );
}
