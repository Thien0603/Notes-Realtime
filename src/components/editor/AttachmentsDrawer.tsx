"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Editor } from "@tiptap/core";
import {
  ImagePlus,
  Loader2,
  Paperclip,
  Plus,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import type { NoteAttachmentRecord } from "@/types/notes";
import { createClient } from "@/lib/supabase/client";

const ALLOWED_IMAGE_MIME = new Set([
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
  "image/gif",
]);

const MAX_IMAGE_SIZE_BYTES = 10 * 1024 * 1024; // 10MB

export interface UploadedNoteImage {
  attachment: NoteAttachmentRecord;
  signedUrl: string;
}

interface AttachmentWithUrl {
  attachment: NoteAttachmentRecord;
  signedUrl: string | null;
}

export interface AttachmentsDrawerProps {
  noteId: string;
  currentUserId: string;
  isOwner: boolean;
  canEdit: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editor: Editor | null;
  refreshSignal?: number;
}

export function sanitizeAttachmentFileName(fileName: string): string {
  const normalized = fileName
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return (normalized || "image.png").slice(0, 80);
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Tải ảnh lên Supabase Storage bucket `note-assets` và lưu metadata vào `note_attachments`.
 * Không bao giờ gọi location.reload().
 */
export async function uploadNoteImage(params: {
  noteId: string;
  userId: string;
  file: File;
}): Promise<UploadedNoteImage> {
  const { noteId, userId, file } = params;

  if (!ALLOWED_IMAGE_MIME.has(file.type.toLowerCase())) {
    throw new Error(
      "Chỉ hỗ trợ tệp ảnh định dạng PNG, JPG, WebP hoặc GIF.",
    );
  }
  if (file.size > MAX_IMAGE_SIZE_BYTES) {
    throw new Error("Kích thước ảnh vượt quá giới hạn 10 MB.");
  }

  const supabase = createClient();
  const safeName = sanitizeAttachmentFileName(file.name || "pasted-image.png");
  const uuid =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  const storagePath = `${noteId}/${uuid}-${safeName}`;

  const { error: uploadError } = await supabase.storage
    .from("note-assets")
    .upload(storagePath, file, {
      contentType: file.type,
      upsert: false,
    });

  if (uploadError) {
    throw new Error(`Tải ảnh lên Storage thất bại: ${uploadError.message}`);
  }

  const { data: attachmentRow, error: insertError } = await supabase
    .from("note_attachments")
    .insert({
      note_id: noteId,
      user_id: userId,
      storage_path: storagePath,
      file_name: file.name || safeName,
      mime_type: file.type,
      size_bytes: file.size,
    } as never)
    .select("*")
    .single();

  const createdAttachment = attachmentRow as NoteAttachmentRecord | null;

  if (insertError || !createdAttachment) {
    // Dọn object nếu insert metadata thất bại
    await supabase.storage.from("note-assets").remove([storagePath]);
    throw new Error(
      insertError?.message || "Không thể lưu thông tin tệp đính kèm.",
    );
  }

  const { data: signedData, error: signedError } = await supabase.storage
    .from("note-assets")
    .createSignedUrl(storagePath, 60 * 60 * 24 * 7);

  if (signedError || !signedData?.signedUrl) {
    throw new Error(
      signedError?.message || "Không thể tạo liên kết hiển thị ảnh.",
    );
  }

  return {
    attachment: createdAttachment,
    signedUrl: signedData.signedUrl,
  };
}

export function AttachmentsDrawer({
  noteId,
  currentUserId,
  isOwner,
  canEdit,
  open,
  onOpenChange,
  editor,
  refreshSignal = 0,
}: AttachmentsDrawerProps) {
  const [items, setItems] = useState<AttachmentWithUrl[]>([]);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadAttachments = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const supabase = createClient();
      const { data, error: fetchError } = await supabase
        .from("note_attachments")
        .select("*")
        .eq("note_id", noteId)
        .order("created_at", { ascending: false });

      if (fetchError) {
        throw new Error(fetchError.message);
      }

      const rows = (data ?? []) as NoteAttachmentRecord[];
      if (rows.length === 0) {
        setItems([]);
        return;
      }

      const paths = rows.map((r) => r.storage_path);
      const { data: signedList } = await supabase.storage
        .from("note-assets")
        .createSignedUrls(paths, 60 * 60 * 24);

      const urlMap = new Map<string, string>();
      for (const entry of signedList ?? []) {
        if (entry.path && entry.signedUrl) {
          urlMap.set(entry.path, entry.signedUrl);
        }
      }

      setItems(
        rows.map((row) => ({
          attachment: row,
          signedUrl: urlMap.get(row.storage_path) ?? null,
        })),
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Không thể tải danh sách ảnh đính kèm.",
      );
    } finally {
      setLoading(false);
    }
  }, [noteId]);

  useEffect(() => {
    if (open) {
      void loadAttachments();
    }
  }, [loadAttachments, open, refreshSignal]);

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

  const handleFilesSelected = async (files: FileList | null) => {
    if (!files || files.length === 0 || !canEdit) return;
    setUploading(true);
    setError(null);

    try {
      const uploadedItems: AttachmentWithUrl[] = [];
      for (const file of Array.from(files)) {
        const res = await uploadNoteImage({
          noteId,
          userId: currentUserId,
          file,
        });
        uploadedItems.push({
          attachment: res.attachment,
          signedUrl: res.signedUrl,
        });
      }
      setItems((prev) => [...uploadedItems, ...prev]);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Tải ảnh lên thất bại.",
      );
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const handleInsertIntoEditor = (item: AttachmentWithUrl) => {
    if (!editor || !canEdit || !item.signedUrl) return;
    editor
      .chain()
      .focus()
      .setImage({
        src: item.signedUrl,
        alt: item.attachment.file_name,
      })
      .run();
  };

  const handleDeleteAttachment = async (item: AttachmentWithUrl) => {
    if (deletingId) return;
    const { attachment } = item;
    if (!isOwner && attachment.user_id !== currentUserId) return;

    setDeletingId(attachment.id);
    setError(null);

    try {
      const supabase = createClient();
      const { error: dbError } = await supabase
        .from("note_attachments")
        .delete()
        .eq("id", attachment.id);

      if (dbError) {
        throw new Error(dbError.message);
      }

      // Chỉ chủ sở hữu note có quyền xóa file vật lý theo RLS Storage policy
      if (isOwner) {
        await supabase.storage
          .from("note-assets")
          .remove([attachment.storage_path]);
      }

      setItems((prev) => prev.filter((x) => x.attachment.id !== attachment.id));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Không thể xóa ảnh đính kèm.",
      );
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <aside
      role="dialog"
      aria-label="Ảnh và tệp đính kèm"
      className="fixed inset-y-0 right-0 z-40 flex w-full max-w-sm flex-col border-l border-[var(--color-border)] bg-[var(--color-surface)] shadow-[0_10px_30px_rgba(24,24,27,0.10)] dark:shadow-[0_12px_32px_rgba(0,0,0,0.50)]"
    >
      <div className="flex h-12 shrink-0 items-center justify-between border-b border-[var(--color-border)] px-4">
        <div className="flex items-center gap-2">
          <Paperclip
            className="h-4 w-4 text-[var(--color-ink-secondary)]"
            strokeWidth={1.5}
          />
          <h2 className="text-sm font-semibold text-[var(--color-ink-primary)]">
            Ảnh đính kèm ({items.length})
          </h2>
        </div>

        <button
          type="button"
          onClick={() => onOpenChange(false)}
          aria-label="Đóng ngăn kéo ảnh đính kèm"
          className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] text-[var(--color-ink-secondary)] hover:bg-[var(--color-rail)]"
        >
          <X className="h-4 w-4" strokeWidth={1.5} />
        </button>
      </div>

      {canEdit && (
        <div className="border-b border-[var(--color-border)] p-4">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            multiple
            className="hidden"
            onChange={(e) => void handleFilesSelected(e.target.files)}
          />
          <button
            type="button"
            disabled={uploading}
            onClick={() => fileInputRef.current?.click()}
            className="flex w-full items-center justify-center gap-2 rounded-[10px] border border-dashed border-[var(--color-border)] bg-[var(--color-canvas)] px-4 py-3 text-xs font-medium text-[var(--color-ink-secondary)] transition-colors hover:border-[var(--color-primary)] hover:text-[var(--color-primary)] disabled:opacity-50"
          >
            {uploading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} />
                Đang tải ảnh lên...
              </>
            ) : (
              <>
                <Upload className="h-4 w-4" strokeWidth={1.5} />
                Tải ảnh lên (PNG, JPG, WebP, GIF ≤ 10MB)
              </>
            )}
          </button>
        </div>
      )}

      {error && (
        <div className="mx-4 mt-3 rounded-[6px] border border-[var(--color-danger)]/30 bg-[var(--color-danger)]/10 px-3 py-2 text-xs text-[var(--color-danger)]">
          {error}
        </div>
      )}

      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        {loading ? (
          <div className="space-y-3">
            <div className="h-32 animate-pulse rounded-[10px] bg-[var(--color-rail)]" />
            <div className="h-32 animate-pulse rounded-[10px] bg-[var(--color-rail)]" />
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <ImagePlus
              className="mb-2 h-8 w-8 text-[var(--color-ink-muted)]"
              strokeWidth={1.5}
            />
            <p className="text-xs font-medium text-[var(--color-ink-secondary)]">
              Chưa có ảnh đính kèm nào
            </p>
            <p className="mt-1 text-[11px] text-[var(--color-ink-muted)]">
              Bạn có thể kéo-thả hoặc dán (Ctrl+V) ảnh trực tiếp vào trang viết.
            </p>
          </div>
        ) : (
          <ul className="space-y-3">
            {items.map((item) => {
              const { attachment, signedUrl } = item;
              const canDelete = isOwner || attachment.user_id === currentUserId;
              return (
                <li
                  key={attachment.id}
                  className="overflow-hidden rounded-[10px] border border-[var(--color-border)] bg-[var(--color-canvas)]"
                >
                  <div className="relative aspect-video w-full bg-[var(--color-rail)]">
                    {signedUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={signedUrl}
                        alt={attachment.file_name}
                        className="h-full w-full object-cover"
                        loading="lazy"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-xs text-[var(--color-ink-muted)]">
                        Không tải được ảnh xem trước
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2 p-2.5">
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs font-medium text-[var(--color-ink-primary)]">
                        {attachment.file_name}
                      </div>
                      <div className="font-mono text-[11px] text-[var(--color-ink-muted)]">
                        {formatBytes(attachment.size_bytes)}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      {canEdit && signedUrl && (
                        <button
                          type="button"
                          onClick={() => handleInsertIntoEditor(item)}
                          title="Chèn vào vị trí con trỏ"
                          className="inline-flex h-7 items-center gap-1 rounded-[6px] border border-[var(--color-border)] bg-[var(--color-surface)] px-2 text-[11px] font-semibold text-[var(--color-primary)] hover:bg-[var(--color-primary-soft)]"
                        >
                          <Plus className="h-3 w-3" strokeWidth={1.75} />
                          Chèn
                        </button>
                      )}
                      {canDelete && (
                        <button
                          type="button"
                          disabled={deletingId === attachment.id}
                          onClick={() => void handleDeleteAttachment(item)}
                          title="Xóa ảnh đính kèm"
                          aria-label={`Xóa ${attachment.file_name}`}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-[6px] text-[var(--color-ink-muted)] hover:bg-[var(--color-danger)]/10 hover:text-[var(--color-danger)] disabled:opacity-40"
                        >
                          <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                        </button>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </aside>
  );
}
