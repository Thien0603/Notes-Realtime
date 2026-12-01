"use client";

import * as React from "react";
import Link from "next/link";
import {
  Folder,
  FolderCog,
  Lock,
  Pin,
  PinOff,
  RotateCcw,
  ShieldAlert,
  Tag as TagIcon,
  Trash2,
  Users,
} from "lucide-react";
import type { FolderRecord, NoteRecord, TagRecord } from "@/types/notes";
import { Badge, TagChip } from "@/components/ui";

export interface NoteCardProps {
  note: NoteRecord;
  folder?: FolderRecord | null;
  viewMode: "grid" | "list";
  isOwner: boolean;
  isTrash?: boolean;
  onPinToggle?: (note: NoteRecord) => void;
  onTrash?: (note: NoteRecord) => void;
  onRestore?: (note: NoteRecord) => void;
  onDeleteForever?: (note: NoteRecord) => void;
  onManageMeta?: (note: NoteRecord) => void;
  onTagClick?: (tag: TagRecord) => void;
}

function formatNoteDate(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(date);
}

/**
 * The ghi chu tren Dashboard (ho tro Grid va List).
 * Ghi chu bi khoa chi hien thi placeholder bao mat, tuyet doi khong lo excerpt.
 */
export function NoteCard({
  note,
  folder,
  viewMode,
  isOwner,
  isTrash = false,
  onPinToggle,
  onTrash,
  onRestore,
  onDeleteForever,
  onManageMeta,
  onTagClick,
}: NoteCardProps) {
  const isPinned = Boolean(note.pinned_at) && !isTrash;
  const formattedDate = formatNoteDate(note.updated_at);
  const titleText = note.title?.trim() || "Ghi chú chưa có tên";
  const excerpt = note.is_locked
    ? ""
    : note.content_text.replace(/\s+/g, " ").trim().slice(0, 160);
  const noteTags = note.tags ?? [];

  const titleHref = isTrash ? undefined : `/notes/${note.id}`;

  if (viewMode === "list") {
    return (
      <article
        className={[
          "group relative flex items-center justify-between gap-4 rounded-[10px] border bg-[var(--color-surface)] px-4 py-3",
          "transition-[border-color,box-shadow,background-color] duration-150 [transition-timing-function:var(--ease-desk)]",
          "hover:border-[var(--color-ink-muted)]/50 hover:shadow-[var(--shadow-card-hover)]",
          isPinned
            ? "border-[var(--color-border)] border-l-2 border-l-[var(--color-primary)]"
            : "border-[var(--color-border)]",
        ].join(" ")}
      >
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            {isPinned && (
              <Pin
                className="h-3.5 w-3.5 shrink-0 text-[var(--color-primary)]"
                strokeWidth={1.5}
                aria-label="Đã ghim"
              />
            )}
            {note.is_locked && (
              <Lock
                className="h-3.5 w-3.5 shrink-0 text-[var(--color-danger)]"
                strokeWidth={1.5}
                aria-label="Đã khóa"
              />
            )}
            {titleHref ? (
              <Link
                href={titleHref}
                className="truncate text-[15px] font-semibold text-[var(--color-ink-primary)] hover:text-[var(--color-primary)]"
              >
                {titleText}
              </Link>
            ) : (
              <span className="truncate text-[15px] font-semibold text-[var(--color-ink-primary)]">
                {titleText}
              </span>
            )}
            {!isOwner && (
              <Badge
                variant="primary"
                icon={<Users className="h-3 w-3" strokeWidth={1.5} />}
              >
                Chia sẻ
              </Badge>
            )}
          </div>

          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[var(--color-ink-muted)]">
            {note.is_locked ? (
              <span className="inline-flex items-center gap-1 text-[var(--color-danger)]">
                <ShieldAlert className="h-3 w-3" strokeWidth={1.5} />
                Nội dung được bảo vệ bằng mật khẩu
              </span>
            ) : (
              <span className="truncate max-w-xl">
                {excerpt || "Ghi chú trống"}
              </span>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-3">
          {folder && (
            <span className="hidden sm:inline-flex items-center gap-1 text-xs text-[var(--color-ink-secondary)]">
              <Folder className="h-3.5 w-3.5 text-[var(--color-ink-muted)]" strokeWidth={1.5} />
              <span className="max-w-[110px] truncate">{folder.name}</span>
            </span>
          )}

          {noteTags.slice(0, 2).map((tag) => (
            <span key={tag.id} className="hidden lg:inline-flex">
              <TagChip
                name={tag.name}
                colorToken={tag.color_token}
                onClick={onTagClick ? () => onTagClick(tag) : undefined}
              />
            </span>
          ))}

          <time
            dateTime={note.updated_at}
            className="hidden sm:inline-block text-xs tabular-nums text-[var(--color-ink-muted)]"
          >
            {formattedDate}
          </time>

          <div className="flex items-center gap-1">
            {!isTrash && isOwner && onPinToggle && (
              <button
                type="button"
                onClick={() => onPinToggle(note)}
                title={isPinned ? "Bỏ ghim" : "Ghim ghi chú"}
                aria-label={isPinned ? "Bỏ ghim" : "Ghim ghi chú"}
                className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] text-[var(--color-ink-muted)] hover:bg-[var(--color-rail)] hover:text-[var(--color-ink-primary)]"
              >
                {isPinned ? (
                  <PinOff className="h-3.5 w-3.5" strokeWidth={1.5} />
                ) : (
                  <Pin className="h-3.5 w-3.5" strokeWidth={1.5} />
                )}
              </button>
            )}

            {!isTrash && isOwner && onManageMeta && (
              <button
                type="button"
                onClick={() => onManageMeta(note)}
                title="Thư mục & nhãn"
                aria-label="Phân loại thư mục và nhãn"
                className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] text-[var(--color-ink-muted)] hover:bg-[var(--color-rail)] hover:text-[var(--color-ink-primary)]"
              >
                <FolderCog className="h-3.5 w-3.5" strokeWidth={1.5} />
              </button>
            )}

            {!isTrash && isOwner && onTrash && (
              <button
                type="button"
                onClick={() => onTrash(note)}
                title="Chuyển vào thùng rác"
                aria-label="Chuyển vào thùng rác"
                className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] text-[var(--color-ink-muted)] hover:bg-[var(--color-danger-soft)] hover:text-[var(--color-danger)]"
              >
                <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
              </button>
            )}

            {isTrash && isOwner && onRestore && (
              <button
                type="button"
                onClick={() => onRestore(note)}
                title="Khôi phục"
                aria-label="Khôi phục ghi chú"
                className="inline-flex h-8 items-center gap-1 rounded-[6px] px-2.5 text-xs font-medium text-[var(--color-ink-secondary)] hover:bg-[var(--color-rail)] hover:text-[var(--color-ink-primary)]"
              >
                <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} />
                <span>Khôi phục</span>
              </button>
            )}

            {isTrash && isOwner && onDeleteForever && (
              <button
                type="button"
                onClick={() => onDeleteForever(note)}
                title="Xóa vĩnh viễn"
                aria-label="Xóa vĩnh viễn"
                className="inline-flex h-8 items-center gap-1 rounded-[6px] px-2.5 text-xs font-medium text-[var(--color-danger)] hover:bg-[var(--color-danger-soft)]"
              >
                <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                <span>Xóa hẳn</span>
              </button>
            )}
          </div>
        </div>
      </article>
    );
  }

  // Grid Card View
  return (
    <article
      className={[
        "group relative flex flex-col justify-between rounded-[14px] border bg-[var(--color-surface)] p-4 sm:p-5",
        "transition-[border-color,box-shadow,transform] duration-150 [transition-timing-function:var(--ease-desk)]",
        "hover:border-[var(--color-ink-muted)]/50 hover:shadow-[var(--shadow-card-hover)]",
        isPinned
          ? "border-[var(--color-border)] border-t-2 border-t-[var(--color-primary)]"
          : "border-[var(--color-border)]",
      ].join(" ")}
    >
      <div>
        {/* Card Header: Title + Quick Pin/Actions */}
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            {titleHref ? (
              <Link
                href={titleHref}
                className="line-clamp-2 text-[17px] font-semibold leading-[1.35] tracking-[-0.01em] text-[var(--color-ink-primary)] hover:text-[var(--color-primary)]"
              >
                {titleText}
              </Link>
            ) : (
              <h3 className="line-clamp-2 text-[17px] font-semibold leading-[1.35] tracking-[-0.01em] text-[var(--color-ink-primary)]">
                {titleText}
              </h3>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-0.5">
            {!isTrash && isOwner && onPinToggle && (
              <button
                type="button"
                onClick={() => onPinToggle(note)}
                title={isPinned ? "Bỏ ghim" : "Ghim ghi chú"}
                aria-label={isPinned ? "Bỏ ghim" : "Ghim ghi chú"}
                className={[
                  "inline-flex h-8 w-8 items-center justify-center rounded-[6px] transition-colors",
                  isPinned
                    ? "text-[var(--color-primary)] hover:bg-[var(--color-primary-soft)]"
                    : "text-[var(--color-ink-muted)] opacity-100 md:opacity-0 md:group-hover:opacity-100 focus:opacity-100 hover:bg-[var(--color-rail)] hover:text-[var(--color-ink-primary)]",
                ].join(" ")}
              >
                {isPinned ? (
                  <Pin className="h-4 w-4 rotate-45" strokeWidth={1.5} />
                ) : (
                  <Pin className="h-4 w-4" strokeWidth={1.5} />
                )}
              </button>
            )}
            {!isTrash && isOwner && onManageMeta && (
              <button
                type="button"
                onClick={() => onManageMeta(note)}
                title="Thư mục & nhãn"
                aria-label="Phân loại thư mục và nhãn"
                className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] text-[var(--color-ink-muted)] opacity-100 md:opacity-0 md:group-hover:opacity-100 focus:opacity-100 hover:bg-[var(--color-rail)] hover:text-[var(--color-ink-primary)]"
              >
                <TagIcon className="h-3.5 w-3.5" strokeWidth={1.5} />
              </button>
            )}
            {!isTrash && isOwner && onTrash && (
              <button
                type="button"
                onClick={() => onTrash(note)}
                title="Chuyển vào thùng rác"
                aria-label="Chuyển vào thùng rác"
                className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] text-[var(--color-ink-muted)] opacity-100 md:opacity-0 md:group-hover:opacity-100 focus:opacity-100 hover:bg-[var(--color-danger-soft)] hover:text-[var(--color-danger)]"
              >
                <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
              </button>
            )}
          </div>
        </div>

        {/* Body Excerpt OR Locked Placeholder */}
        {note.is_locked ? (
          <div className="mt-3 flex items-center gap-2.5 rounded-[10px] border border-[var(--color-border)] bg-[var(--color-rail)]/65 px-3 py-3 text-xs text-[var(--color-ink-secondary)]">
            <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--color-danger-soft)] text-[var(--color-danger)]">
              <Lock className="h-3.5 w-3.5" strokeWidth={1.5} />
            </span>
            <div className="min-w-0">
              <p className="font-semibold text-[var(--color-ink-primary)]">
                Ghi chú đã được khóa
              </p>
              <p className="text-[11px] text-[var(--color-ink-muted)]">
                Nhập mật khẩu để xem nội dung
              </p>
            </div>
          </div>
        ) : titleHref ? (
          <Link href={titleHref} className="mt-2.5 block">
            <p className="line-clamp-3 text-sm leading-relaxed text-[var(--color-ink-secondary)]">
              {excerpt || "Nhấn để bắt đầu viết nội dung..."}
            </p>
          </Link>
        ) : (
          <p className="mt-2.5 line-clamp-3 text-sm leading-relaxed text-[var(--color-ink-secondary)]">
            {excerpt || "Ghi chú trống"}
          </p>
        )}
      </div>

      {/* Card Footer: Tags, Folder, Date or Trash Actions */}
      <div className="mt-4 pt-3 border-t border-[var(--color-border)]/70">
        {isTrash && isOwner ? (
          <div className="flex items-center justify-between gap-2">
            <time
              dateTime={note.updated_at}
              className="text-xs tabular-nums text-[var(--color-ink-muted)]"
            >
              {formattedDate}
            </time>
            <div className="flex items-center gap-1.5">
              {onRestore && (
                <button
                  type="button"
                  onClick={() => onRestore(note)}
                  className="inline-flex items-center gap-1 rounded-[6px] border border-[var(--color-border)] px-2.5 py-1 text-xs font-medium text-[var(--color-ink-primary)] hover:bg-[var(--color-rail)]"
                >
                  <RotateCcw className="h-3 w-3" strokeWidth={1.5} />
                  Khôi phục
                </button>
              )}
              {onDeleteForever && (
                <button
                  type="button"
                  onClick={() => onDeleteForever(note)}
                  className="inline-flex items-center gap-1 rounded-[6px] px-2.5 py-1 text-xs font-medium text-[var(--color-danger)] hover:bg-[var(--color-danger-soft)]"
                >
                  <Trash2 className="h-3 w-3" strokeWidth={1.5} />
                  Xóa hẳn
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5 min-w-0">
              {!isOwner && (
                <Badge
                  variant="primary"
                  icon={<Users className="h-3 w-3" strokeWidth={1.5} />}
                >
                  Chia sẻ
                </Badge>
              )}
              {folder && (
                <span className="inline-flex items-center gap-1 rounded-[6px] bg-[var(--color-rail)] px-2 py-0.5 text-[11px] font-medium text-[var(--color-ink-secondary)]">
                  <Folder className="h-3 w-3 text-[var(--color-ink-muted)]" strokeWidth={1.5} />
                  <span className="max-w-[90px] truncate">{folder.name}</span>
                </span>
              )}
              {noteTags.slice(0, 2).map((tag) => (
                <TagChip
                  key={tag.id}
                  name={tag.name}
                  colorToken={tag.color_token}
                  onClick={onTagClick ? () => onTagClick(tag) : undefined}
                />
              ))}
              {noteTags.length > 2 && (
                <span className="text-[11px] font-medium text-[var(--color-ink-muted)]">
                  +{noteTags.length - 2}
                </span>
              )}
            </div>

            <time
              dateTime={note.updated_at}
              className="ml-auto shrink-0 text-xs tabular-nums text-[var(--color-ink-muted)]"
            >
              {formattedDate}
            </time>
          </div>
        )}
      </div>
    </article>
  );
}
