"use client";

import Link from "next/link";
import { useActionState } from "react";
import { FileText } from "lucide-react";
import { forgotPasswordAction, type AuthActionState } from "../actions";

const initialState: AuthActionState = {};

export default function ForgotPasswordPage() {
  const [state, formAction, isPending] = useActionState(
    forgotPasswordAction,
    initialState,
  );

  return (
    <main className="flex min-h-screen items-center justify-center bg-[var(--color-canvas)] px-4 py-12">
      <div className="w-full max-w-md rounded-[14px] border border-[var(--color-border)] bg-[var(--color-surface)] p-8">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] bg-[var(--color-primary)] text-white">
            <FileText className="h-4 w-4" strokeWidth={1.5} />
          </span>
          <span className="text-base font-semibold">QuietDesk</span>
        </div>

        <h1 className="mt-6 text-2xl font-bold tracking-tight">
          Khôi phục mật khẩu
        </h1>
        <p className="mt-1 text-sm text-[var(--color-ink-secondary)]">
          Nhập email đăng ký để nhận liên kết đặt lại mật khẩu.
        </p>

        {state.error && (
          <div
            role="alert"
            className="mt-4 rounded-[6px] border border-[var(--color-danger)]/30 bg-[var(--color-danger)]/10 px-3.5 py-2.5 text-sm text-[var(--color-danger)]"
          >
            {state.error}
          </div>
        )}

        {state.success && (
          <div
            role="status"
            className="mt-4 rounded-[6px] border border-[var(--color-synced)]/30 bg-[var(--color-synced)]/10 px-3.5 py-2.5 text-sm text-[var(--color-synced)]"
          >
            {state.success}
          </div>
        )}

        <form action={formAction} className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="email"
              className="block text-xs font-semibold text-[var(--color-ink-secondary)]"
            >
              Email
            </label>
            <input
              id="email"
              name="email"
              type="email"
              required
              autoComplete="email"
              placeholder="name@company.com"
              className="mt-1.5 w-full rounded-[6px] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2.5 text-sm outline-none transition focus:border-[var(--color-primary)] focus:ring-2 focus:ring-[var(--color-primary)]/20"
            />
          </div>

          <button
            type="submit"
            disabled={isPending}
            className="w-full rounded-[6px] bg-[var(--color-primary)] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--color-primary-hover)] disabled:opacity-50"
          >
            {isPending ? "Đang gửi..." : "Gửi liên kết đặt lại"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-[var(--color-ink-secondary)]">
          <Link
            href="/login"
            className="font-semibold text-[var(--color-primary)] hover:underline"
          >
            ← Quay lại đăng nhập
          </Link>
        </p>
      </div>
    </main>
  );
}
