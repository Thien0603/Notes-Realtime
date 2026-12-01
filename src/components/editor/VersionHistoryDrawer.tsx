"use client";

import { useCallback, useEffect, useState } from "react";
import type { Editor, JSONContent } from "@tiptap/core";
import * as Y from "yjs";
import {
  Clock,
  History,
  Plus,
  RotateCcw,
  X,
} from "lucide-react";
import type { Json, NoteVersionRecord } from "@/types/notes";
import { prosemirrorToMarkdown } from "@/lib/export/toMarkdown";

export interface VersionHistoryDrawerProps {
  noteId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editor: Editor | null;
  ydoc: Y.Doc;
  canEdit: boolean;
  onCreateSnapshot: (summary?: string) => Promise<void>;
  onTitleRestored?: (title: string) => void;
}

function decodeSnapshotBytes(value: string | null | undefined): Uint8Array | null {
  if (!value) return null;
  if (value.startsWith("\\x") || value.startsWith("\\X")) {
    const hex = value.slice(2);
    const bytes = new Uint8Array(Math.floor(hex.length / 2));
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
    }
    return bytes;
  }

  try {
    const binary = window.atob(value);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

interface VersionItem extends Omit<NoteVersionRecord, "snapshot_ydoc"> {
  snapshot_ydoc?: string | null;
  ydocBase64?: string | null;
  created_by_profile?: {
    display_name: string;
    avatar_url: string | null;
  } | null;
}

function normalizeVersionsPayload(payload: unknown): VersionItem[] {
  if (Array.isArray(payload)) {
    return payload as VersionItem[];
  }
  if (
    typeof payload === "object" &&
    payload !== null &&
    "versions" in payload &&
    Array.isArray((payload as { versions: unknown }).versions)
  ) {
    return (payload as { versions: VersionItem[] }).versions;
  }
  return [];
}

export function VersionHistoryDrawer({
  noteId,
  open,
  onOpenChange,
  editor,
  ydoc,
  canEdit,
  onCreateSnapshot,
  onTitleRestored,
}: VersionHistoryDrawerProps) {
  const [versions, setVersions] = useState<VersionItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [restoringId, setRestoringId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadVersions = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/notes/${noteId}/versions`, {
        method: "GET",
        cache: "no-store",
      });
      if (!response.ok) {
        throw new Error(`Không thể tải lịch sử phiên bản (${response.status})`);
      }
      const data: unknown = await response.json();
      const list = normalizeVersionsPayload(data);
      setVersions(list);
      setSelectedId((prev) => prev ?? list[0]?.id ?? null);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Không thể tải danh sách lịch sử phiên bản.",
      );
    } finally {
      setLoading(false);
    }
  }, [noteId]);

  useEffect(() => {
    if (open) {
      void loadVersions();
    }
  }, [loadVersions, open]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onOpenChange(false);
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onOpenChange, open]);

  if (!open) return null;

  const selectedVersion =
    versions.find((v) => v.id === selectedId) ?? versions[0] ?? null;

  const handleCreateManual = async () => {
    if (!canEdit || creating) return;
    setCreating(true);
    setError(null);
    try {
      await onCreateSnapshot("Lưu mốc thủ công");
      await loadVersions();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Không thể tạo mốc phiên bản mới.",
      );
    } finally {
      setCreating(false);
    }
  };

  const handleRestore = async (version: VersionItem) => {
    if (!canEdit || restoringId) return;
    setRestoringId(version.id);
    setError(null);

    try {
      // Gọi API khôi phục của Gói 3 để server cập nhật DB & tạo mốc lịch sử khôi phục
      const response = await fetch(`/api/notes/${noteId}/versions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          versionId: version.id,
          summary: `Khôi phục từ mốc ${formatDateTime(version.created_at)}`,
        }),
      });

      if (!response.ok) {
        const errPayload = (await response.json().catch(() => ({}))) as {
          error?: string;
        };
        throw new Error(
          errPayload.error ||
            `Không thể khôi phục phiên bản (${response.status})`,
        );
      }

      const restoredPayload = (await response.json().catch(() => ({}))) as {
        ydocBase64?: string | null;
      };

      const encodedSnapshot =
        restoredPayload.ydocBase64 ??
        version.ydocBase64 ??
        version.snapshot_ydoc;
      const snapshotBytes = decodeSnapshotBytes(encodedSnapshot);

      const hasJsonContent =
        version.content_json !== null &&
        typeof version.content_json === "object" &&
        !Array.isArray(version.content_json) &&
        "type" in version.content_json;

      if (snapshotBytes && snapshotBytes.length > 0) {
        // Giải mã snapshot Y.Doc để lấy title đồng bộ và áp trạng thái vào editor/ydoc
        const tempDoc = new Y.Doc();
        Y.applyUpdate(tempDoc, snapshotBytes);
        const restoredTitle =
          tempDoc.getText("title").toString() || version.title;

        ydoc.transact(() => {
          const titleText = ydoc.getText("title");
          titleText.delete(0, titleText.length);
          titleText.insert(0, restoredTitle);
        }, "version-restore");

        if (editor && hasJsonContent) {
          editor.commands.setContent(version.content_json as JSONContent);
        } else {
          Y.applyUpdate(ydoc, snapshotBytes, "version-restore");
        }
        onTitleRestored?.(restoredTitle);
        tempDoc.destroy();
      } else if (editor && hasJsonContent) {
        ydoc.transact(() => {
          const titleText = ydoc.getText("title");
          titleText.delete(0, titleText.length);
          titleText.insert(0, version.title);
        }, "version-restore");
        editor.commands.setContent(version.content_json as JSONContent);
        onTitleRestored?.(version.title);
      }

      await loadVersions();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Không thể khôi phục phiên bản đã chọn.",
      );
    } finally {
      setRestoringId(null);
    }
  };

  const previewMarkdown = selectedVersion
    ? prosemirrorToMarkdown(selectedVersion.content_json as Json, {
        includeFrontmatter: false,
      })
    : "";

  return (
    <aside
      role="dialog"
      aria-label="Lịch sử phiên bản"
      className="fixed inset-y-0 right-0 z-40 flex w-full max-w-md flex-col border-l border-[var(--color-border)] bg-[var(--color-surface)] shadow-[0_10px_30px_rgba(24,24,27,0.10)] dark:shadow-[0_12px_32px_rgba(0,0,0,0.50)]"
    >
      <div className="flex h-12 shrink-0 items-center justify-between border-b border-[var(--color-border)] px-4">
        <div className="flex items-center gap-2">
          <History
            className="h-4 w-4 text-[var(--color-ink-secondary)]"
            strokeWidth={1.5}
          />
          <h2 className="text-sm font-semibold text-[var(--color-ink-primary)]">
            Lịch sử phiên bản
          </h2>
        </div>

        <div className="flex items-center gap-1.5">
          {canEdit && (
            <button
              type="button"
              onClick={handleCreateManual}
              disabled={creating}
              className="inline-flex h-7 items-center gap-1 rounded-[6px] bg-[var(--color-primary)] px-2.5 text-xs font-semibold text-white transition-colors hover:bg-[var(--color-primary-hover)] disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={1.75} />
              {creating ? "Đang lưu..." : "Lưu mốc"}
            </button>
          )}
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            aria-label="Đóng lịch sử phiên bản"
            className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] text-[var(--color-ink-secondary)] hover:bg-[var(--color-rail)]"
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>
      </div>

      {error && (
        <div className="mx-4 mt-3 rounded-[6px] border border-[var(--color-danger)]/30 bg-[var(--color-danger)]/10 px-3 py-2 text-xs text-[var(--color-danger)]">
          {error}
        </div>
      )}

      <div className="flex min-h-0 flex-1 flex-col divide-y divide-[var(--color-border)]">
        <div className="max-h-64 overflow-y-auto p-3">
          {loading ? (
            <div className="space-y-2.5 py-2">
              <div className="h-12 animate-pulse rounded-[6px] bg-[var(--color-rail)]" />
              <div className="h-12 animate-pulse rounded-[6px] bg-[var(--color-rail)]" />
              <div className="h-12 animate-pulse rounded-[6px] bg-[var(--color-rail)]" />
            </div>
          ) : versions.length === 0 ? (
            <div className="py-6 text-center text-xs text-[var(--color-ink-muted)]">
              Chưa có mốc phiên bản nào. Nhấn{" "}
              <kbd className="rounded-[4px] border border-[var(--color-border)] bg-[var(--color-canvas)] px-1.5 py-0.5 font-mono text-[11px]">
                Ctrl+S
              </kbd>{" "}
              để lưu mốc đầu tiên.
            </div>
          ) : (
            <ul className="space-y-1.5">
              {versions.map((version) => {
                const isSelected = selectedVersion?.id === version.id;
                return (
                  <li key={version.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(version.id)}
                      className={`w-full rounded-[6px] border px-3 py-2 text-left transition-colors ${
                        isSelected
                          ? "border-[var(--color-primary)]/40 bg-[var(--color-primary-soft)]"
                          : "border-transparent hover:bg-[var(--color-rail)]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-xs font-semibold text-[var(--color-ink-primary)]">
                          {version.summary || "Bản lưu tự động"}
                        </span>
                        <span className="inline-flex shrink-0 items-center gap-1 font-mono text-[11px] tabular-nums text-[var(--color-ink-muted)]">
                          <Clock className="h-3 w-3" strokeWidth={1.5} />
                          {formatDateTime(version.created_at)}
                        </span>
                      </div>
                      <div className="mt-0.5 truncate text-[11px] text-[var(--color-ink-secondary)]">
                        {version.title || "Ghi chú chưa có tên"}
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="flex min-h-0 flex-1 flex-col p-4">
          {selectedVersion ? (
            <>
              <div className="mb-3 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold text-[var(--color-ink-primary)]">
                    {selectedVersion.title || "Ghi chú chưa có tên"}
                  </div>
                  <div className="font-mono text-[11px] text-[var(--color-ink-muted)]">
                    {formatDateTime(selectedVersion.created_at)}
                  </div>
                </div>

                {canEdit && (
                  <button
                    type="button"
                    onClick={() => handleRestore(selectedVersion)}
                    disabled={restoringId !== null}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-[6px] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1.5 text-xs font-semibold text-[var(--color-primary)] transition-colors hover:bg-[var(--color-primary-soft)] disabled:opacity-50"
                  >
                    <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} />
                    {restoringId === selectedVersion.id
                      ? "Đang khôi phục..."
                      : "Khôi phục"}
                  </button>
                )}
              </div>

              <div className="min-h-0 flex-1 overflow-y-auto rounded-[10px] border border-[var(--color-border)] bg-[var(--color-canvas)] p-3">
                {previewMarkdown ? (
                  <pre className="whitespace-pre-wrap break-words font-sans text-xs leading-relaxed text-[var(--color-ink-primary)]">
                    {previewMarkdown}
                  </pre>
                ) : (
                  <p className="text-xs italic text-[var(--color-ink-muted)]">
                    Phiên bản này chưa có nội dung văn bản.
                  </p>
                )}
              </div>
            </>
          ) : (
            <div className="flex flex-1 items-center justify-center text-xs text-[var(--color-ink-muted)]">
              Chọn một mốc thời gian ở trên để xem trước.
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}
