"use client";

import * as React from "react";
import { X } from "lucide-react";

export interface DrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  side?: "left" | "right";
  title?: string;
  widthClassName?: string;
  children: React.ReactNode;
}

/**
 * Slide-over Drawer cho dieu huong Mobile va bang thanh tra Inspector Desktop.
 */
export function Drawer({
  open,
  onOpenChange,
  side = "right",
  title,
  widthClassName = "w-[280px] sm:w-[320px]",
  children,
}: DrawerProps) {
  const titleId = React.useId();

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

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onOpenChange]);

  if (!open) return null;

  const isLeft = side === "left";

  return (
    <div className="fixed inset-0 z-50 flex" role="presentation">
      <div
        aria-hidden="true"
        onClick={() => onOpenChange(false)}
        className="animate-desk-fade fixed inset-0 bg-[var(--color-backdrop)] backdrop-blur-[2px]"
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        className={[
          "relative z-10 flex h-full flex-col bg-[var(--color-rail)] text-[var(--color-ink-primary)] shadow-[var(--shadow-overlay)]",
          isLeft
            ? "mr-auto border-r border-[var(--color-border)] animate-desk-drawer-left"
            : "ml-auto border-l border-[var(--color-border)] animate-desk-drawer-right",
          widthClassName,
        ].join(" ")}
      >
        {title && (
          <div className="flex h-12 shrink-0 items-center justify-between border-b border-[var(--color-border)] px-4">
            <h2 id={titleId} className="text-sm font-semibold">
              {title}
            </h2>
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              aria-label="Đóng ngăn kéo"
              className="inline-flex h-10 w-10 items-center justify-center rounded-[6px] text-[var(--color-ink-secondary)] hover:bg-[var(--color-surface)] hover:text-[var(--color-ink-primary)] md:h-8 md:w-8"
            >
              <X className="h-4 w-4" strokeWidth={1.5} />
            </button>
          </div>
        )}
        <div className="flex-1 overflow-y-auto">{children}</div>
      </aside>
    </div>
  );
}
