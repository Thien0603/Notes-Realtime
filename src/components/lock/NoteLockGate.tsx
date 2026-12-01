"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Eye, EyeOff, Lock, ShieldCheck } from "lucide-react";

export interface NoteLockGateProps {
  noteId: string;
  noteTitle?: string;
  onUnlocked?: () => void;
  backHref?: string;
}

export function NoteLockGate({
  noteId,
  noteTitle,
  onUnlocked,
  backHref = "/notes",
}: NoteLockGateProps) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!password) {
      setError("Vui lòng nhập mật khẩu ghi chú.");
      return;
    }

    setError(null);
    setIsSubmitting(true);

    try {
      const response = await fetch(`/api/notes/${encodeURIComponent(noteId)}/lock`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        ok?: boolean;
      };

      if (!response.ok) {
        setError(data.error ?? "Mật khẩu không chính xác. Vui lòng thử lại.");
        return;
      }

      setPassword("");
      if (onUnlocked) {
        onUnlocked();
      } else {
        router.refresh();
      }
    } catch {
      setError("Không thể kết nối máy chủ để xác thực mật khẩu.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-[70vh] items-center justify-center bg-[var(--color-canvas)] px-4 py-12">
      <div className="w-full max-w-md rounded-[14px] border border-[var(--color-border)] bg-[var(--color-surface)] p-7 transition-all duration-150">
        <div className="flex items-start justify-between gap-4">
          <div className="inline-flex h-10 w-10 items-center justify-center rounded-[10px] border border-[var(--color-border)] bg-[var(--color-rail)] text-[var(--color-danger)]">
            <Lock className="h-5 w-5" strokeWidth={1.5} />
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--color-border)] bg-[var(--color-canvas)] px-2.5 py-1 text-xs font-semibold text-[var(--color-ink-secondary)]">
            <ShieldCheck className="h-3.5 w-3.5 text-[var(--color-primary)]" strokeWidth={1.5} />
            Đã mã hóa phiên mở khóa
          </span>
        </div>

        <h1 className="mt-5 text-xl font-bold tracking-tight text-[var(--color-ink-primary)]">
          Ghi chú được bảo vệ bằng mật khẩu
        </h1>
        {noteTitle ? (
          <p className="mt-1.5 truncate text-sm font-medium text-[var(--color-ink-secondary)]">
            {noteTitle}
          </p>
        ) : null}
        <p className="mt-2 text-sm leading-relaxed text-[var(--color-ink-muted)]">
          Nhập mật khẩu riêng của ghi chú để mở khóa nội dung trong phiên làm việc hiện tại.
        </p>

        {error ? (
          <div
            role="alert"
            className="mt-4 rounded-[6px] border border-[var(--color-danger)]/30 bg-[var(--color-danger)]/10 px-3.5 py-2.5 text-sm text-[var(--color-danger)]"
          >
            {error}
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="note-unlock-password"
              className="block text-xs font-semibold tracking-wide text-[var(--color-ink-secondary)]"
            >
              Mật khẩu ghi chú
            </label>
            <div className="relative mt-1.5">
              <input
                id="note-unlock-password"
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoFocus
                autoComplete="current-password"
                placeholder="Nhập mật khẩu để mở khóa..."
                disabled={isSubmitting}
                className="w-full rounded-[6px] border border-[var(--color-border)] bg-[var(--color-surface)] py-2.5 pr-10 pl-3 text-sm text-[var(--color-ink-primary)] outline-none transition-[border-color,box-shadow] duration-150 focus:border-[var(--color-primary)] focus:ring-[3px] focus:ring-[var(--color-primary)]/15 disabled:opacity-50"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                className="absolute inset-y-0 right-1.5 my-auto inline-flex h-8 w-8 items-center justify-center rounded-[6px] text-[var(--color-ink-muted)] transition-colors hover:bg-[var(--color-rail)] hover:text-[var(--color-ink-primary)]"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" strokeWidth={1.5} />
                ) : (
                  <Eye className="h-4 w-4" strokeWidth={1.5} />
                )}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 pt-1">
            <Link
              href={backHref}
              className="inline-flex items-center gap-1.5 rounded-[6px] px-3 py-2 text-sm font-medium text-[var(--color-ink-secondary)] transition-colors hover:bg-[var(--color-rail)] hover:text-[var(--color-ink-primary)]"
            >
              <ArrowLeft className="h-4 w-4" strokeWidth={1.5} />
              Quay lại
            </Link>
            <button
              type="submit"
              disabled={isSubmitting || password.length === 0}
              className="inline-flex items-center justify-center gap-2 rounded-[6px] bg-[var(--color-primary)] px-4 py-2 text-sm font-semibold text-white transition-colors duration-150 hover:bg-[var(--color-primary-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-primary)] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Lock className="h-4 w-4" strokeWidth={1.5} />
              {isSubmitting ? "Đang mở khóa..." : "Mở khóa ghi chú"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
