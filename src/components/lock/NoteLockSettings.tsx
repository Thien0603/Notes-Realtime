"use client";

import { useState, type FormEvent } from "react";
import { Eye, EyeOff, KeyRound, Lock, LockOpen, ShieldAlert } from "lucide-react";
import type { NoteLockSettingsProps } from "@/types/contracts";

type SettingsMode = "change" | "remove";

export function NoteLockSettings({
  noteId,
  isLocked: initialIsLocked,
  isOwner,
  onLockChanged,
}: NoteLockSettingsProps) {
  const [isLocked, setIsLocked] = useState(initialIsLocked);
  const [mode, setMode] = useState<SettingsMode>("change");
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  if (!isOwner) {
    return (
      <div className="rounded-[10px] border border-[var(--color-border)] bg-[var(--color-canvas)] p-4">
        <div className="flex items-center gap-2 text-sm font-medium text-[var(--color-ink-primary)]">
          {isLocked ? (
            <>
              <Lock className="h-4 w-4 text-[var(--color-danger)]" strokeWidth={1.5} />
              <span>Ghi chú đang được bảo vệ bằng mật khẩu</span>
            </>
          ) : (
            <>
              <LockOpen className="h-4 w-4 text-[var(--color-ink-muted)]" strokeWidth={1.5} />
              <span>Ghi chú không đặt mật khẩu</span>
            </>
          )}
        </div>
        <p className="mt-1.5 text-xs text-[var(--color-ink-muted)]">
          Chỉ chủ sở hữu mới có thể đặt, đổi hoặc gỡ mật khẩu bảo vệ ghi chú này.
        </p>
      </div>
    );
  }

  function resetFields() {
    setOldPassword("");
    setNewPassword("");
    setConfirmPassword("");
  }

  async function handleSetOrChange(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccessMessage(null);

    if (isLocked && !oldPassword) {
      setError("Vui lòng nhập mật khẩu hiện tại.");
      return;
    }
    if (newPassword.length < 4) {
      setError("Mật khẩu mới phải có ít nhất 4 ký tự.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Mật khẩu xác nhận không khớp.");
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch(`/api/notes/${encodeURIComponent(noteId)}/lock`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          newPassword,
          ...(isLocked ? { oldPassword } : {}),
        }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        message?: string;
      };

      if (!response.ok) {
        setError(data.error ?? "Không thể cập nhật mật khẩu ghi chú.");
        return;
      }

      setIsLocked(true);
      onLockChanged?.(true);
      resetFields();
      setSuccessMessage(
        data.message ??
          (isLocked
            ? "Đã đổi mật khẩu ghi chú thành công."
            : "Đã bật khóa mật khẩu cho ghi chú."),
      );
    } catch {
      setError("Không thể kết nối máy chủ. Vui lòng thử lại.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleRemoveLock(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccessMessage(null);

    if (!oldPassword) {
      setError("Vui lòng nhập mật khẩu hiện tại để gỡ khóa.");
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch(`/api/notes/${encodeURIComponent(noteId)}/lock`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ oldPassword }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        message?: string;
      };

      if (!response.ok) {
        setError(data.error ?? "Không thể gỡ khóa mật khẩu.");
        return;
      }

      setIsLocked(false);
      onLockChanged?.(false);
      resetFields();
      setMode("change");
      setSuccessMessage(data.message ?? "Đã gỡ khóa mật khẩu cho ghi chú.");
    } catch {
      setError("Không thể kết nối máy chủ. Vui lòng thử lại.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="rounded-[14px] border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span
            className={`inline-flex h-8 w-8 items-center justify-center rounded-[6px] border border-[var(--color-border)] ${
              isLocked
                ? "bg-[var(--color-danger)]/10 text-[var(--color-danger)]"
                : "bg-[var(--color-rail)] text-[var(--color-ink-secondary)]"
            }`}
          >
            {isLocked ? (
              <Lock className="h-4 w-4" strokeWidth={1.5} />
            ) : (
              <LockOpen className="h-4 w-4" strokeWidth={1.5} />
            )}
          </span>
          <div>
            <h3 className="text-sm font-semibold text-[var(--color-ink-primary)]">
              Khóa ghi chú bằng mật khẩu
            </h3>
            <p className="text-xs text-[var(--color-ink-muted)]">
              {isLocked
                ? "Đang bật — yêu cầu mật khẩu trước khi xem hoặc sửa."
                : "Đang tắt — mọi người có quyền truy cập đều mở được trực tiếp."}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowPasswords((prev) => !prev)}
          aria-label={showPasswords ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
          className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] text-[var(--color-ink-muted)] transition-colors hover:bg-[var(--color-rail)] hover:text-[var(--color-ink-primary)]"
        >
          {showPasswords ? (
            <EyeOff className="h-4 w-4" strokeWidth={1.5} />
          ) : (
            <Eye className="h-4 w-4" strokeWidth={1.5} />
          )}
        </button>
      </div>

      {isLocked ? (
        <div className="mt-4 flex gap-1.5 rounded-[6px] bg-[var(--color-rail)] p-1">
          <button
            type="button"
            onClick={() => {
              setMode("change");
              setError(null);
              setSuccessMessage(null);
            }}
            className={`flex-1 rounded-[4px] px-3 py-1.5 text-xs font-semibold transition-colors ${
              mode === "change"
                ? "bg-[var(--color-surface)] text-[var(--color-ink-primary)]"
                : "text-[var(--color-ink-secondary)] hover:text-[var(--color-ink-primary)]"
            }`}
          >
            Đổi mật khẩu
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("remove");
              setError(null);
              setSuccessMessage(null);
            }}
            className={`flex-1 rounded-[4px] px-3 py-1.5 text-xs font-semibold transition-colors ${
              mode === "remove"
                ? "bg-[var(--color-surface)] text-[var(--color-danger)]"
                : "text-[var(--color-ink-secondary)] hover:text-[var(--color-ink-primary)]"
            }`}
          >
            Gỡ khóa
          </button>
        </div>
      ) : null}

      {error ? (
        <div
          role="alert"
          className="mt-4 rounded-[6px] border border-[var(--color-danger)]/30 bg-[var(--color-danger)]/10 px-3 py-2 text-xs text-[var(--color-danger)]"
        >
          {error}
        </div>
      ) : null}

      {successMessage ? (
        <div
          role="status"
          className="mt-4 rounded-[6px] border border-[var(--color-synced)]/30 bg-[var(--color-synced)]/10 px-3 py-2 text-xs text-[var(--color-synced)]"
        >
          {successMessage}
        </div>
      ) : null}

      {isLocked && mode === "remove" ? (
        <form onSubmit={handleRemoveLock} className="mt-4 space-y-3">
          <div>
            <label
              htmlFor="lock-remove-old-password"
              className="block text-xs font-semibold text-[var(--color-ink-secondary)]"
            >
              Mật khẩu hiện tại
            </label>
            <input
              id="lock-remove-old-password"
              type={showPasswords ? "text" : "password"}
              value={oldPassword}
              onChange={(e) => setOldPassword(e.target.value)}
              placeholder="Nhập mật khẩu hiện tại..."
              disabled={isSubmitting}
              className="mt-1.5 w-full rounded-[6px] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-ink-primary)] outline-none transition focus:border-[var(--color-primary)] focus:ring-[3px] focus:ring-[var(--color-primary)]/15"
            />
          </div>
          <div className="flex items-center gap-2 rounded-[6px] border border-[var(--color-border)] bg-[var(--color-canvas)] px-3 py-2 text-xs text-[var(--color-ink-muted)]">
            <ShieldAlert className="h-4 w-4 shrink-0 text-[var(--color-offline)]" strokeWidth={1.5} />
            <span>Sau khi gỡ khóa, ghi chú không còn yêu cầu mật khẩu khi mở.</span>
          </div>
          <button
            type="submit"
            disabled={isSubmitting || !oldPassword}
            className="inline-flex w-full items-center justify-center gap-2 rounded-[6px] bg-[var(--color-danger)] px-4 py-2 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <LockOpen className="h-4 w-4" strokeWidth={1.5} />
            {isSubmitting ? "Đang gỡ khóa..." : "Xác nhận gỡ khóa"}
          </button>
        </form>
      ) : (
        <form onSubmit={handleSetOrChange} className="mt-4 space-y-3">
          {isLocked ? (
            <div>
              <label
                htmlFor="lock-old-password"
                className="block text-xs font-semibold text-[var(--color-ink-secondary)]"
              >
                Mật khẩu hiện tại
              </label>
              <input
                id="lock-old-password"
                type={showPasswords ? "text" : "password"}
                value={oldPassword}
                onChange={(e) => setOldPassword(e.target.value)}
                placeholder="Nhập mật khẩu hiện tại..."
                disabled={isSubmitting}
                className="mt-1.5 w-full rounded-[6px] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-ink-primary)] outline-none transition focus:border-[var(--color-primary)] focus:ring-[3px] focus:ring-[var(--color-primary)]/15"
              />
            </div>
          ) : null}

          <div>
            <label
              htmlFor="lock-new-password"
              className="block text-xs font-semibold text-[var(--color-ink-secondary)]"
            >
              {isLocked ? "Mật khẩu mới" : "Đặt mật khẩu (tối thiểu 4 ký tự)"}
            </label>
            <input
              id="lock-new-password"
              type={showPasswords ? "text" : "password"}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Nhập mật khẩu mới..."
              disabled={isSubmitting}
              className="mt-1.5 w-full rounded-[6px] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-ink-primary)] outline-none transition focus:border-[var(--color-primary)] focus:ring-[3px] focus:ring-[var(--color-primary)]/15"
            />
          </div>

          <div>
            <label
              htmlFor="lock-confirm-password"
              className="block text-xs font-semibold text-[var(--color-ink-secondary)]"
            >
              Xác nhận mật khẩu
            </label>
            <input
              id="lock-confirm-password"
              type={showPasswords ? "text" : "password"}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Nhập lại mật khẩu..."
              disabled={isSubmitting}
              className="mt-1.5 w-full rounded-[6px] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-ink-primary)] outline-none transition focus:border-[var(--color-primary)] focus:ring-[3px] focus:ring-[var(--color-primary)]/15"
            />
          </div>

          <button
            type="submit"
            disabled={isSubmitting || newPassword.length < 4}
            className="inline-flex w-full items-center justify-center gap-2 rounded-[6px] bg-[var(--color-primary)] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[var(--color-primary-hover)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <KeyRound className="h-4 w-4" strokeWidth={1.5} />
            {isSubmitting
              ? "Đang lưu..."
              : isLocked
                ? "Cập nhật mật khẩu"
                : "Bật khóa mật khẩu"}
          </button>
        </form>
      )}
    </div>
  );
}
