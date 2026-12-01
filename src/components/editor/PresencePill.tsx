"use client";

import { useEffect, useRef, useState } from "react";
import { CheckCircle2, CloudOff, HardDrive, Radio, Users } from "lucide-react";
import type { CollaboratorPresence, SyncStatus } from "@/types/notes";

export interface PresencePillProps {
  status: SyncStatus;
  collaborators: CollaboratorPresence[];
  currentUserId: string;
  lastSavedAt?: string | null;
  error?: string | null;
  isSyncedLocal?: boolean;
  isSyncedRemote?: boolean;
}

const STATUS_META: Record<
  SyncStatus,
  { label: string; dotColor: string; pulse?: boolean }
> = {
  synced: {
    label: "Đã đồng bộ",
    dotColor: "var(--color-synced)",
  },
  syncing: {
    label: "Đang lưu...",
    dotColor: "var(--color-primary)",
    pulse: true,
  },
  offline: {
    label: "Ngoại tuyến — lưu cục bộ",
    dotColor: "var(--color-offline)",
  },
  connecting: {
    label: "Đang kết nối...",
    dotColor: "var(--color-ink-muted)",
    pulse: true,
  },
  error: {
    label: "Lỗi đồng bộ",
    dotColor: "var(--color-danger)",
  },
};

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 0 || !parts[0]) return "?";
  if (parts.length === 1) return parts[0].slice(0, 1).toUpperCase();
  const last = parts[parts.length - 1] ?? "";
  return `${parts[0].slice(0, 1)}${last.slice(0, 1)}`.toUpperCase();
}

function roleLabel(role: CollaboratorPresence["role"]): string {
  switch (role) {
    case "owner":
      return "Chủ sở hữu";
    case "editor":
      return "Chỉnh sửa";
    case "viewer":
      return "Chỉ xem";
  }
}

function formatTime(iso: string | null | undefined): string {
  if (!iso) return "Chưa có";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Chưa có";
  return date.toLocaleTimeString("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export function PresencePill({
  status,
  collaborators,
  currentUserId,
  lastSavedAt,
  error,
  isSyncedLocal = false,
  isSyncedRemote = false,
}: PresencePillProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const meta = STATUS_META[status];
  const others = collaborators.filter((c) => c.userId !== currentUserId);
  const visibleAvatars = others.slice(0, 3);
  const overflowCount = Math.max(0, others.length - visibleAvatars.length);

  return (
    <div ref={containerRef} className="relative inline-flex items-center">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-label={`Trạng thái đồng bộ: ${meta.label}`}
        className="inline-flex h-7 items-center gap-2 rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 text-xs font-semibold text-[var(--color-ink-secondary)] transition-colors duration-150 hover:bg-[var(--color-rail)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-primary)]"
      >
        <span
          className={`h-1.5 w-1.5 shrink-0 rounded-full ${
            meta.pulse ? "animate-pulse" : ""
          }`}
          style={{ backgroundColor: meta.dotColor }}
          aria-hidden="true"
        />
        <span className="whitespace-nowrap">{meta.label}</span>

        {others.length > 0 && (
          <span className="ml-0.5 flex items-center -space-x-1.5 border-l border-[var(--color-border)] pl-2">
            {visibleAvatars.map((person) => (
              <span
                key={person.userId}
                title={`${person.displayName} (${roleLabel(person.role)})`}
                className="relative inline-flex h-5 w-5 items-center justify-center overflow-hidden rounded-full border-2 bg-[var(--color-rail)] text-[10px] font-semibold text-[var(--color-ink-primary)]"
                style={{ borderColor: person.color }}
              >
                {person.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={person.avatarUrl}
                    alt={person.displayName}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span
                    className="flex h-full w-full items-center justify-center text-white"
                    style={{ backgroundColor: person.color }}
                  >
                    {getInitials(person.displayName)}
                  </span>
                )}
              </span>
            ))}
            {overflowCount > 0 && (
              <span className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-[var(--color-border)] bg-[var(--color-rail)] text-[10px] font-semibold text-[var(--color-ink-secondary)]">
                +{overflowCount}
              </span>
            )}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Thông tin đồng bộ và cộng tác viên"
          className="absolute right-0 top-full z-40 mt-2 w-72 rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface)] p-3 text-xs shadow-[0_10px_30px_rgba(24,24,27,0.10),0_1px_3px_rgba(24,24,27,0.06)] dark:shadow-[0_12px_32px_rgba(0,0,0,0.50)]"
        >
          <div className="mb-2.5 flex items-center justify-between border-b border-[var(--color-border)] pb-2">
            <span className="font-semibold text-[var(--color-ink-primary)]">
              Chẩn đoán đồng bộ CRDT
            </span>
            <span
              className="inline-flex items-center gap-1 font-medium"
              style={{ color: meta.dotColor }}
            >
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: meta.dotColor }}
              />
              {meta.label}
            </span>
          </div>

          <div className="space-y-1.5 text-[var(--color-ink-secondary)]">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5">
                <HardDrive className="h-3.5 w-3.5" strokeWidth={1.5} />
                Bộ nhớ cục bộ (IndexedDB)
              </span>
              <span className="font-mono text-[11px] text-[var(--color-ink-primary)]">
                {isSyncedLocal ? "Sẵn sàng" : "Đang nạp"}
              </span>
            </div>

            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5">
                {status === "offline" ? (
                  <CloudOff className="h-3.5 w-3.5" strokeWidth={1.5} />
                ) : (
                  <Radio className="h-3.5 w-3.5" strokeWidth={1.5} />
                )}
                Kênh Realtime
              </span>
              <span className="font-mono text-[11px] text-[var(--color-ink-primary)]">
                {isSyncedRemote ? "Đã kết nối" : status === "offline" ? "Ngoại tuyến" : "Đang chờ"}
              </span>
            </div>

            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                Lưu máy chủ gần nhất
              </span>
              <span className="font-mono text-[11px] tabular-nums text-[var(--color-ink-primary)]">
                {formatTime(lastSavedAt)}
              </span>
            </div>
          </div>

          {error && (
            <div className="mt-2.5 rounded-[6px] border border-[var(--color-danger)]/30 bg-[var(--color-danger)]/10 px-2.5 py-1.5 text-[11px] text-[var(--color-danger)]">
              {error}
            </div>
          )}

          <div className="mt-3 border-t border-[var(--color-border)] pt-2.5">
            <div className="mb-1.5 flex items-center gap-1.5 font-semibold text-[var(--color-ink-primary)]">
              <Users className="h-3.5 w-3.5" strokeWidth={1.5} />
              Đang mở ghi chú ({collaborators.length})
            </div>

            {collaborators.length === 0 ? (
              <p className="text-[11px] text-[var(--color-ink-muted)]">
                Chỉ có bạn đang trực tuyến.
              </p>
            ) : (
              <ul className="max-h-36 space-y-1.5 overflow-y-auto">
                {collaborators.map((person) => {
                  const isSelf = person.userId === currentUserId;
                  return (
                    <li
                      key={person.userId}
                      className="flex items-center justify-between gap-2 rounded-[6px] px-1.5 py-1 hover:bg-[var(--color-rail)]"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: person.color }}
                        />
                        <span className="truncate text-[var(--color-ink-primary)]">
                          {person.displayName}
                          {isSelf ? " (Bạn)" : ""}
                        </span>
                      </div>
                      <span className="shrink-0 text-[11px] text-[var(--color-ink-muted)]">
                        {roleLabel(person.role)}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
