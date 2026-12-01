"use client";

import * as React from "react";
import { X } from "lucide-react";

export interface DialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: string;
  description?: string;
  maxWidthClassName?: string;
  children: React.ReactNode;
}

/**
 * Hop thoai modal chuan accessibility (Esc de dong, scrim backdrop, focus trap co ban).
 */
export function Dialog({
  open,
  onOpenChange,
  title,
  description,
  maxWidthClassName = "max-w-md",
  children,
}: DialogProps) {
  const titleId = React.useId();
  const descriptionId = React.useId();
  const panelRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!open) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        onOpenChange(false);
      }
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);

    // Focus vao phan tu dau tien ben trong dialog neu co
    const timer = window.setTimeout(() => {
      const target = panelRef.current?.querySelector<HTMLElement>(
        "input, textarea, select, button:not([data-dialog-close])",
      );
      target?.focus();
    }, 10);

    return () => {
      window.clearTimeout(timer);
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onOpenChange]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="presentation"
    >
      <div
        aria-hidden="true"
        onClick={() => onOpenChange(false)}
        className="animate-desk-fade fixed inset-0 bg-[var(--color-backdrop)] backdrop-blur-[4px]"
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        aria-describedby={description ? descriptionId : undefined}
        className={[
          "animate-desk-scale relative z-10 w-full rounded-[14px] border border-[var(--color-border)]",
          "bg-[var(--color-surface)] p-6 shadow-[var(--shadow-overlay)]",
          maxWidthClassName,
        ].join(" ")}
      >
        <button
          type="button"
          data-dialog-close="true"
          onClick={() => onOpenChange(false)}
          aria-label="Đóng hộp thoại"
          className="absolute right-4 top-4 inline-flex h-8 w-8 items-center justify-center rounded-[6px] text-[var(--color-ink-muted)] transition-colors hover:bg-[var(--color-rail)] hover:text-[var(--color-ink-primary)]"
        >
          <X className="h-4 w-4" strokeWidth={1.5} />
        </button>

        {title && (
          <div className="pr-8">
            <h2
              id={titleId}
              className="text-lg font-semibold tracking-[-0.01em] text-[var(--color-ink-primary)]"
            >
              {title}
            </h2>
            {description && (
              <p
                id={descriptionId}
                className="mt-1 text-sm text-[var(--color-ink-secondary)]"
              >
                {description}
              </p>
            )}
          </div>
        )}

        <div className={title ? "mt-5" : ""}>{children}</div>
      </div>
    </div>
  );
}

export function DialogFooter({
  className = "",
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={`mt-6 flex items-center justify-end gap-2 ${className}`}>
      {children}
    </div>
  );
}
