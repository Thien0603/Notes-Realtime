"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  Check,
  Copy,
  Globe,
  Info,
  Lock,
  Mail,
  RefreshCw,
  Share2,
  Trash2,
  UserPlus,
  X,
} from "lucide-react";
import type { ShareDialogProps } from "@/types/contracts";
import type { NoteShareRecord, ShareRole } from "@/types/notes";

interface EmailStatusNotice {
  sent: boolean;
  skipped: boolean;
  reason?: string;
}

export function ShareDialog({
  noteId,
  noteTitle,
  isOwner,
  initialShares,
  initialPublicToken,
  initialPublicRole,
  open,
  onOpenChange,
}: ShareDialogProps) {
  const [shares, setShares] = useState<NoteShareRecord[]>(initialShares);
  const [publicToken, setPublicToken] = useState<string | null>(
    initialPublicToken,
  );
  const [publicRole, setPublicRole] = useState<ShareRole>(
    initialPublicRole ?? "viewer",
  );
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<ShareRole>("viewer");
  const [isInviting, setIsInviting] = useState(false);
  const [isTogglingPublic, setIsTogglingPublic] = useState(false);
  const [removingShareId, setRemovingShareId] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [emailNotice, setEmailNotice] = useState<EmailStatusNotice | null>(null);
  const [isNoteLocked, setIsNoteLocked] = useState(false);

  useEffect(() => {
    setShares(initialShares);
  }, [initialShares]);

  useEffect(() => {
    setPublicToken(initialPublicToken);
    setPublicRole(initialPublicRole ?? "viewer");
  }, [initialPublicToken, initialPublicRole]);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onOpenChange(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onOpenChange]);

  const publicShareUrl = useMemo(() => {
    if (!publicToken) return "";
    if (typeof window !== "undefined") {
      return `${window.location.origin}/share/${publicToken}`;
    }
    return `/share/${publicToken}`;
  }, [publicToken]);

  if (!open) return null;

  async function handleInvite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isOwner) return;

    const trimmedEmail = inviteEmail.trim();
    if (!trimmedEmail) {
      setError("Vui lòng nhập địa chỉ email người nhận.");
      return;
    }

    setError(null);
    setStatusNote(null);
    setEmailNotice(null);
    setIsInviting(true);

    try {
      const response = await fetch("/api/share", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          noteId,
          email: trimmedEmail,
          role: inviteRole,
        }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        share?: NoteShareRecord;
        emailStatus?: EmailStatusNotice;
      };

      if (!response.ok || !data.share) {
        setError(data.error ?? "Không thể chia sẻ ghi chú. Vui lòng thử lại.");
        return;
      }

      const savedShare = data.share;
      setShares((prev) => {
        const exists = prev.some(
          (item) =>
            item.id === savedShare.id ||
            item.invited_email.toLowerCase() ===
              savedShare.invited_email.toLowerCase(),
        );
        if (exists) {
          return prev.map((item) =>
            item.id === savedShare.id ||
            item.invited_email.toLowerCase() ===
              savedShare.invited_email.toLowerCase()
              ? savedShare
              : item,
          );
        }
        return [savedShare, ...prev];
      });

      setInviteEmail("");
      setStatusNote(`Đã cấp quyền cho ${savedShare.invited_email}.`);
      if (data.emailStatus) {
        setEmailNotice(data.emailStatus);
      }
    } catch {
      setError("Không thể kết nối máy chủ khi chia sẻ ghi chú.");
    } finally {
      setIsInviting(false);
    }
  }

  async function handleRemoveShare(share: NoteShareRecord) {
    if (!isOwner) return;
    setError(null);
    setStatusNote(null);
    setRemovingShareId(share.id);

    try {
      const response = await fetch("/api/share", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          noteId,
          shareId: share.id,
        }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
      };

      if (!response.ok) {
        setError(data.error ?? "Không thể hủy quyền chia sẻ.");
        return;
      }

      setShares((prev) => prev.filter((item) => item.id !== share.id));
      setStatusNote(`Đã gỡ quyền của ${share.invited_email}.`);
    } catch {
      setError("Không thể kết nối máy chủ khi xóa quyền chia sẻ.");
    } finally {
      setRemovingShareId(null);
    }
  }

  async function handlePublicLinkUpdate(options: {
    enabled: boolean;
    role?: ShareRole;
    regenerate?: boolean;
  }) {
    if (!isOwner) return;
    setError(null);
    setStatusNote(null);
    setIsTogglingPublic(true);

    try {
      const response = await fetch("/api/share", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          noteId,
          enabled: options.enabled,
          role: options.role ?? publicRole,
          regenerate: options.regenerate ?? false,
        }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        publicShareToken?: string | null;
        publicShareRole?: ShareRole | null;
        isNoteLocked?: boolean;
      };

      if (!response.ok) {
        setError(data.error ?? "Không thể cập nhật liên kết công khai.");
        return;
      }

      setPublicToken(data.publicShareToken ?? null);
      if (data.publicShareRole) {
        setPublicRole(data.publicShareRole);
      }
      setIsNoteLocked(Boolean(data.isNoteLocked));
      setStatusNote(
        data.publicShareToken
          ? "Đã cập nhật liên kết chia sẻ công khai."
          : "Đã tắt liên kết chia sẻ công khai.",
      );
    } catch {
      setError("Không thể kết nối máy chủ khi cập nhật liên kết.");
    } finally {
      setIsTogglingPublic(false);
    }
  }

  async function handleCopyLink() {
    if (!publicShareUrl) return;
    try {
      await navigator.clipboard.writeText(publicShareUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      setError("Trình duyệt không cho phép sao chép tự động. Hãy sao chép thủ công.");
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-dialog-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/30 px-4 py-6 backdrop-blur-[4px]"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onOpenChange(false);
        }
      }}
    >
      <div className="w-full max-w-lg rounded-[14px] border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-[0_24px_64px_rgba(24,24,27,0.18)]">
        <div className="flex items-start justify-between gap-4 border-b border-[var(--color-border)] pb-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[var(--color-primary)]">
              <Share2 className="h-4 w-4 shrink-0" strokeWidth={1.5} />
              <span className="text-xs font-semibold tracking-wide uppercase">
                Chia sẻ ghi chú
              </span>
            </div>
            <h2
              id="share-dialog-title"
              className="mt-1 truncate text-lg font-semibold text-[var(--color-ink-primary)]"
            >
              {noteTitle || "Ghi chú chưa có tên"}
            </h2>
          </div>

          <button
            type="button"
            onClick={() => onOpenChange(false)}
            aria-label="Đóng hộp thoại chia sẻ"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[6px] text-[var(--color-ink-muted)] transition-colors hover:bg-[var(--color-rail)] hover:text-[var(--color-ink-primary)]"
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>

        {error ? (
          <div
            role="alert"
            className="mt-4 rounded-[6px] border border-[var(--color-danger)]/30 bg-[var(--color-danger)]/10 px-3.5 py-2.5 text-sm text-[var(--color-danger)]"
          >
            {error}
          </div>
        ) : null}

        {statusNote ? (
          <div
            role="status"
            className="mt-4 rounded-[6px] border border-[var(--color-synced)]/30 bg-[var(--color-synced)]/10 px-3.5 py-2.5 text-sm text-[var(--color-synced)]"
          >
            {statusNote}
          </div>
        ) : null}

        {emailNotice && !emailNotice.sent ? (
          <div className="mt-3 flex items-start gap-2 rounded-[6px] border border-[var(--color-border)] bg-[var(--color-canvas)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--color-ink-secondary)]">
            <Info
              className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-offline)]"
              strokeWidth={1.5}
            />
            <span>
              {emailNotice.skipped
                ? "Email thông báo chưa được gửi tự động vì máy chủ chưa bật Resend (RESEND_API_KEY). Người được mời vẫn truy cập được ghi chú ngay khi đăng nhập."
                : emailNotice.reason ??
                  "Email thông báo chưa gửi được, nhưng quyền truy cập đã được cấp thành công."}
            </span>
          </div>
        ) : null}

        {isOwner ? (
          <form onSubmit={handleInvite} className="mt-5">
            <label
              htmlFor="share-invite-email"
              className="block text-xs font-semibold text-[var(--color-ink-secondary)]"
            >
              Mời cộng tác qua email
            </label>
            <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
              <div className="relative flex-1">
                <Mail
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--color-ink-muted)]"
                  strokeWidth={1.5}
                />
                <input
                  id="share-invite-email"
                  type="email"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="colleague@company.com"
                  disabled={isInviting}
                  className="w-full rounded-[6px] border border-[var(--color-border)] bg-[var(--color-surface)] py-2 pr-3 pl-9 text-sm text-[var(--color-ink-primary)] outline-none transition focus:border-[var(--color-primary)] focus:ring-[3px] focus:ring-[var(--color-primary)]/15"
                />
              </div>
              <select
                aria-label="Quyền chia sẻ"
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value as ShareRole)}
                disabled={isInviting}
                className="rounded-[6px] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-ink-primary)] outline-none transition focus:border-[var(--color-primary)]"
              >
                <option value="viewer">Chỉ xem</option>
                <option value="editor">Chỉnh sửa</option>
              </select>
              <button
                type="submit"
                disabled={isInviting || !inviteEmail.trim()}
                className="inline-flex items-center justify-center gap-1.5 rounded-[6px] bg-[var(--color-primary)] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[var(--color-primary-hover)] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <UserPlus className="h-4 w-4" strokeWidth={1.5} />
                {isInviting ? "Đang gửi..." : "Mời"}
              </button>
            </div>
          </form>
        ) : (
          <p className="mt-4 text-xs text-[var(--color-ink-muted)]">
            Bạn đang xem danh sách chia sẻ ở chế độ chỉ đọc. Chỉ chủ sở hữu mới có thể thay đổi quyền.
          </p>
        )}

        <div className="mt-5">
          <h3 className="text-xs font-semibold tracking-wide text-[var(--color-ink-secondary)] uppercase">
            Người được cấp quyền ({shares.length})
          </h3>

          {shares.length === 0 ? (
            <p className="mt-2 rounded-[6px] border border-dashed border-[var(--color-border)] bg-[var(--color-canvas)] px-3.5 py-3 text-xs text-[var(--color-ink-muted)]">
              Chưa có ai được chia sẻ riêng qua email.
            </p>
          ) : (
            <ul className="mt-2 max-h-44 space-y-2 overflow-y-auto pr-1">
              {shares.map((share) => (
                <li
                  key={share.id}
                  className="flex items-center justify-between gap-3 rounded-[6px] border border-[var(--color-border)] bg-[var(--color-canvas)] px-3 py-2"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-[var(--color-ink-primary)]">
                      {share.invited_email}
                    </p>
                    <p className="text-xs text-[var(--color-ink-muted)]">
                      {share.role === "editor" ? "Chỉnh sửa" : "Chỉ xem"} •{" "}
                      {share.user_id ? "Đã có tài khoản" : "Chờ đăng ký"}
                    </p>
                  </div>
                  {isOwner ? (
                    <button
                      type="button"
                      onClick={() => handleRemoveShare(share)}
                      disabled={removingShareId === share.id}
                      aria-label={`Gỡ quyền của ${share.invited_email}`}
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[6px] text-[var(--color-ink-muted)] transition-colors hover:bg-[var(--color-danger)]/10 hover:text-[var(--color-danger)] disabled:opacity-40"
                    >
                      <Trash2 className="h-4 w-4" strokeWidth={1.5} />
                    </button>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="mt-5 border-t border-[var(--color-border)] pt-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] border border-[var(--color-border)] bg-[var(--color-rail)] text-[var(--color-primary)]">
                <Globe className="h-4 w-4" strokeWidth={1.5} />
              </span>
              <div>
                <p className="text-sm font-semibold text-[var(--color-ink-primary)]">
                  Liên kết chia sẻ công khai
                </p>
                <p className="text-xs text-[var(--color-ink-muted)]">
                  Bất kỳ ai có liên kết đều có thể truy cập
                </p>
              </div>
            </div>

            {isOwner ? (
              <button
                type="button"
                role="switch"
                aria-checked={Boolean(publicToken)}
                disabled={isTogglingPublic}
                onClick={() =>
                  handlePublicLinkUpdate({
                    enabled: !publicToken,
                    role: publicRole,
                  })
                }
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors disabled:opacity-50 ${
                  publicToken
                    ? "bg-[var(--color-primary-soft)] text-[var(--color-primary)]"
                    : "border border-[var(--color-border)] bg-[var(--color-canvas)] text-[var(--color-ink-secondary)] hover:bg-[var(--color-rail)]"
                }`}
              >
                {publicToken ? "Đang bật" : "Đang tắt"}
              </button>
            ) : null}
          </div>

          {publicToken ? (
            <div className="mt-3 space-y-2.5 rounded-[10px] border border-[var(--color-border)] bg-[var(--color-canvas)] p-3">
              {isNoteLocked ? (
                <div className="flex items-center gap-2 text-xs text-[var(--color-offline)]">
                  <Lock className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
                  <span>
                    Ghi chú đang khóa mật khẩu — người ngoài sẽ bị chặn xem qua link công khai cho tới khi bạn gỡ khóa.
                  </span>
                </div>
              ) : null}

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={publicShareUrl}
                  aria-label="Đường dẫn chia sẻ công khai"
                  className="min-w-0 flex-1 rounded-[6px] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1.5 font-mono text-xs text-[var(--color-ink-secondary)] outline-none"
                />
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="inline-flex items-center gap-1.5 rounded-[6px] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--color-ink-primary)] transition-colors hover:bg-[var(--color-rail)]"
                >
                  {copiedLink ? (
                    <>
                      <Check
                        className="h-3.5 w-3.5 text-[var(--color-synced)]"
                        strokeWidth={1.5}
                      />
                      Đã chép
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" strokeWidth={1.5} />
                      Sao chép
                    </>
                  )}
                </button>
              </div>

              {isOwner ? (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex items-center gap-2">
                    <label
                      htmlFor="public-share-role"
                      className="text-xs text-[var(--color-ink-secondary)]"
                    >
                      Quyền qua liên kết:
                    </label>
                    <select
                      id="public-share-role"
                      value={publicRole}
                      disabled={isTogglingPublic}
                      onChange={(e) =>
                        handlePublicLinkUpdate({
                          enabled: true,
                          role: e.target.value as ShareRole,
                        })
                      }
                      className="rounded-[6px] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1 text-xs font-medium text-[var(--color-ink-primary)] outline-none"
                    >
                      <option value="viewer">Chỉ xem</option>
                      <option value="editor">Cho phép sửa</option>
                    </select>
                  </div>

                  <button
                    type="button"
                    disabled={isTogglingPublic}
                    onClick={() =>
                      handlePublicLinkUpdate({
                        enabled: true,
                        role: publicRole,
                        regenerate: true,
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-[6px] px-2 py-1 text-xs font-medium text-[var(--color-ink-secondary)] transition-colors hover:bg-[var(--color-rail)] hover:text-[var(--color-ink-primary)]"
                  >
                    <RefreshCw className="h-3 w-3" strokeWidth={1.5} />
                    Tạo link mới
                  </button>
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
