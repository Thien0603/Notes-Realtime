"use client";

import * as React from "react";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Info,
  X,
} from "lucide-react";

export type ToastVariant = "default" | "success" | "warning" | "error";

export interface ToastInput {
  title: string;
  description?: string;
  variant?: ToastVariant;
  duration?: number;
}

interface ToastItem extends ToastInput {
  id: string;
}

interface ToastContextValue {
  toast: (input: ToastInput) => void;
  dismiss: (id: string) => void;
}

const ToastContext = React.createContext<ToastContextValue | null>(null);

const variantIconMap: Record<ToastVariant, React.ReactNode> = {
  default: (
    <Info
      className="h-4 w-4 text-[var(--color-primary)] shrink-0"
      strokeWidth={1.5}
    />
  ),
  success: (
    <CheckCircle2
      className="h-4 w-4 text-[var(--color-synced)] shrink-0"
      strokeWidth={1.5}
    />
  ),
  warning: (
    <AlertTriangle
      className="h-4 w-4 text-[var(--color-offline)] shrink-0"
      strokeWidth={1.5}
    />
  ),
  error: (
    <AlertCircle
      className="h-4 w-4 text-[var(--color-danger)] shrink-0"
      strokeWidth={1.5}
    />
  ),
};

/**
 * He thong thong bao Toast nhe nhang o goc duoi ben phai.
 */
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = React.useState<ToastItem[]>([]);
  const timersRef = React.useRef<Map<string, number>>(new Map());

  const dismiss = React.useCallback((id: string) => {
    const timer = timersRef.current.get(id);
    if (timer) {
      window.clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setItems((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const toast = React.useCallback(
    ({ duration = 3600, variant = "default", ...rest }: ToastInput) => {
      const id =
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random()}`;

      setItems((prev) => [...prev.slice(-3), { id, variant, duration, ...rest }]);

      if (duration > 0) {
        const timer = window.setTimeout(() => {
          dismiss(id);
        }, duration);
        timersRef.current.set(id, timer);
      }
    },
    [dismiss],
  );

  React.useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((timer) => window.clearTimeout(timer));
      timers.clear();
    };
  }, []);

  return (
    <ToastContext.Provider value={{ toast, dismiss }}>
      {children}
      <div
        aria-live="polite"
        aria-label="Thông báo hệ thống"
        className="no-print pointer-events-none fixed bottom-4 right-4 z-[60] flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0"
      >
        {items.map((item) => (
          <div
            key={item.id}
            role="status"
            className="animate-desk-scale pointer-events-auto flex items-start gap-3 rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface)] p-3.5 shadow-[var(--shadow-overlay)]"
          >
            <div className="mt-0.5">{variantIconMap[item.variant ?? "default"]}</div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-[var(--color-ink-primary)]">
                {item.title}
              </p>
              {item.description && (
                <p className="mt-0.5 text-xs leading-relaxed text-[var(--color-ink-secondary)]">
                  {item.description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismiss(item.id)}
              aria-label="Đóng thông báo"
              className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-[4px] text-[var(--color-ink-muted)] hover:bg-[var(--color-rail)] hover:text-[var(--color-ink-primary)]"
            >
              <X className="h-3.5 w-3.5" strokeWidth={1.5} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = React.useContext(ToastContext);
  if (!ctx) {
    return {
      toast: () => {},
      dismiss: () => {},
    };
  }
  return ctx;
}
