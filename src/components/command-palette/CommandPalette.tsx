"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Command } from "cmdk";
import {
  FileText,
  Folder,
  Lock,
  Moon,
  Pin,
  Plus,
  Search,
  Settings,
  Sun,
  Trash2,
  Users,
} from "lucide-react";
import type { FolderRecord, NoteRecord, TagRecord } from "@/types/notes";
import { getTagDotStyle } from "@/components/ui";
import { useTheme } from "@/components/layout/ThemeProvider";
import type { WorkspaceFilter } from "@/components/layout/SidebarRail";

export function normalizeVietnameseSearch(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .trim();
}

export interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  notes?: NoteRecord[];
  folders?: FolderRecord[];
  tags?: TagRecord[];
  onCreateNote?: () => void | Promise<void>;
  onSelectFilter?: (filter: WorkspaceFilter) => void;
}

/**
 * Bang lenh nhanh Ctrl+K dung cmdk theo phong cach The Quiet Study Desk.
 */
export function CommandPalette({
  open,
  onOpenChange,
  notes = [],
  folders = [],
  tags = [],
  onCreateNote,
  onSelectFilter,
}: CommandPaletteProps) {
  const router = useRouter();
  const { resolvedTheme, toggleTheme } = useTheme();
  const [search, setSearch] = React.useState("");

  React.useEffect(() => {
    if (!open) {
      setSearch("");
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        onOpenChange(false);
      }
    };

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onOpenChange]);

  if (!open) return null;

  const activeNotes = notes.filter((note) => !note.deleted_at).slice(0, 20);

  const navigateFilter = (filter: WorkspaceFilter) => {
    onOpenChange(false);
    if (onSelectFilter) {
      onSelectFilter(filter);
      return;
    }

    switch (filter.type) {
      case "all":
        router.push("/notes");
        break;
      case "pinned":
        router.push("/notes?view=pinned");
        break;
      case "shared":
        router.push("/notes?view=shared");
        break;
      case "trash":
        router.push("/notes?view=trash");
        break;
      case "folder":
        router.push(`/notes?folder=${encodeURIComponent(filter.folderId)}`);
        break;
      case "tag":
        router.push(`/notes?tag=${encodeURIComponent(filter.tagId)}`);
        break;
    }
  };

  const itemClass =
    "flex cursor-pointer items-center justify-between gap-3 rounded-[6px] px-3 py-2 text-sm text-[var(--color-ink-primary)] transition-colors data-[selected=true]:bg-[var(--color-primary-soft)] data-[selected=true]:text-[var(--color-primary)]";

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-start justify-center px-4 pt-[12vh]"
      role="presentation"
    >
      <div
        aria-hidden="true"
        onClick={() => onOpenChange(false)}
        className="animate-desk-fade fixed inset-0 bg-[var(--color-backdrop)] backdrop-blur-[4px]"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Bảng lệnh nhanh"
        className="animate-desk-scale relative z-10 w-full max-w-[580px] overflow-hidden rounded-[14px] border border-[var(--color-border)] bg-[var(--color-surface)] shadow-[var(--shadow-command)]"
      >
        <Command
          label="Bảng lệnh nhanh"
          filter={(value, query, keywords) => {
            const q = normalizeVietnameseSearch(query);
            if (!q) return 1;
            const target = normalizeVietnameseSearch(
              [value, ...(keywords ?? [])].join(" "),
            );
            if (target.includes(q)) return 1;
            const tokens = q.split(/\s+/).filter(Boolean);
            return tokens.every((token) => target.includes(token)) ? 0.8 : 0;
          }}
        >
          <div className="flex items-center gap-2.5 border-b border-[var(--color-border)] px-4 py-3">
            <Search
              className="h-4 w-4 shrink-0 text-[var(--color-ink-muted)]"
              strokeWidth={1.5}
            />
            <Command.Input
              value={search}
              onValueChange={setSearch}
              autoFocus
              placeholder="Tìm ghi chú, thư mục, nhãn hoặc thao tác nhanh..."
              className="w-full bg-transparent text-sm text-[var(--color-ink-primary)] placeholder:text-[var(--color-ink-muted)] focus:outline-none"
            />
            <kbd className="shrink-0 rounded-[4px] border border-[var(--color-border)] bg-[var(--color-rail)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--color-ink-muted)]">
              Esc
            </kbd>
          </div>

          <Command.List className="max-h-[380px] overflow-y-auto p-2">
            <Command.Empty className="py-10 text-center text-sm text-[var(--color-ink-muted)]">
              Không tìm thấy kết quả phù hợp.
            </Command.Empty>

            {/* Thao tac nhanh */}
            <Command.Group
              heading="Thao tác nhanh"
              className="[&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:tracking-[0.02em] [&_[cmdk-group-heading]]:text-[var(--color-ink-muted)]"
            >
              <Command.Item
                value="tao ghi chu moi new note"
                keywords={["tao", "moi", "create", "note"]}
                onSelect={() => {
                  onOpenChange(false);
                  if (onCreateNote) {
                    void onCreateNote();
                  } else {
                    router.push("/notes?new=1");
                  }
                }}
                className={itemClass}
              >
                <span className="flex items-center gap-2.5">
                  <Plus className="h-4 w-4 shrink-0" strokeWidth={1.5} />
                  <span className="font-medium">Tạo ghi chú mới</span>
                </span>
                <span className="text-xs text-[var(--color-ink-muted)]">
                  Thao tác
                </span>
              </Command.Item>

              <Command.Item
                value="doi giao dien sang toi dark light mode"
                keywords={["theme", "dark", "light", "giao dien", "toi", "sang"]}
                onSelect={() => {
                  toggleTheme();
                  onOpenChange(false);
                }}
                className={itemClass}
              >
                <span className="flex items-center gap-2.5">
                  {resolvedTheme === "dark" ? (
                    <Sun className="h-4 w-4 shrink-0" strokeWidth={1.5} />
                  ) : (
                    <Moon className="h-4 w-4 shrink-0" strokeWidth={1.5} />
                  )}
                  <span className="font-medium">
                    {resolvedTheme === "dark"
                      ? "Chuyển sang giao diện Sáng"
                      : "Chuyển sang giao diện Tối"}
                  </span>
                </span>
                <span className="text-xs text-[var(--color-ink-muted)]">
                  Giao diện
                </span>
              </Command.Item>

              <Command.Item
                value="cai dat ho so giao dien settings"
                keywords={["settings", "profile", "tai khoan", "mat khau"]}
                onSelect={() => {
                  onOpenChange(false);
                  router.push("/settings");
                }}
                className={itemClass}
              >
                <span className="flex items-center gap-2.5">
                  <Settings className="h-4 w-4 shrink-0" strokeWidth={1.5} />
                  <span className="font-medium">Cài đặt hồ sơ & giao diện</span>
                </span>
                <span className="text-xs text-[var(--color-ink-muted)]">
                  /settings
                </span>
              </Command.Item>
            </Command.Group>

            {/* Che do xem */}
            <Command.Separator className="my-1.5 h-px bg-[var(--color-border)]" />
            <Command.Group
              heading="Điều hướng"
              className="[&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:tracking-[0.02em] [&_[cmdk-group-heading]]:text-[var(--color-ink-muted)]"
            >
              <Command.Item
                value="tat ca ghi chu all notes"
                onSelect={() => navigateFilter({ type: "all" })}
                className={itemClass}
              >
                <span className="flex items-center gap-2.5">
                  <FileText className="h-4 w-4 shrink-0" strokeWidth={1.5} />
                  <span>Tất cả ghi chú</span>
                </span>
              </Command.Item>
              <Command.Item
                value="ghi chu da ghim pinned"
                onSelect={() => navigateFilter({ type: "pinned" })}
                className={itemClass}
              >
                <span className="flex items-center gap-2.5">
                  <Pin className="h-4 w-4 shrink-0" strokeWidth={1.5} />
                  <span>Ghi chú đã ghim</span>
                </span>
              </Command.Item>
              <Command.Item
                value="chia se voi toi shared"
                onSelect={() => navigateFilter({ type: "shared" })}
                className={itemClass}
              >
                <span className="flex items-center gap-2.5">
                  <Users className="h-4 w-4 shrink-0" strokeWidth={1.5} />
                  <span>Chia sẻ với tôi</span>
                </span>
              </Command.Item>
              <Command.Item
                value="thung rac trash"
                onSelect={() => navigateFilter({ type: "trash" })}
                className={itemClass}
              >
                <span className="flex items-center gap-2.5">
                  <Trash2 className="h-4 w-4 shrink-0" strokeWidth={1.5} />
                  <span>Thùng rác</span>
                </span>
              </Command.Item>
            </Command.Group>

            {/* Ghi chu */}
            {activeNotes.length > 0 && (
              <>
                <Command.Separator className="my-1.5 h-px bg-[var(--color-border)]" />
                <Command.Group
                  heading="Ghi chú gần đây"
                  className="[&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:tracking-[0.02em] [&_[cmdk-group-heading]]:text-[var(--color-ink-muted)]"
                >
                  {activeNotes.map((note) => (
                    <Command.Item
                      key={note.id}
                      value={`note-${note.id}-${note.title}`}
                      keywords={
                        note.is_locked
                          ? [note.title]
                          : [note.title, note.content_text.slice(0, 120)]
                      }
                      onSelect={() => {
                        onOpenChange(false);
                        router.push(`/notes/${note.id}`);
                      }}
                      className={itemClass}
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        {note.is_locked ? (
                          <Lock
                            className="h-4 w-4 shrink-0 text-[var(--color-danger)]"
                            strokeWidth={1.5}
                          />
                        ) : (
                          <FileText
                            className="h-4 w-4 shrink-0 text-[var(--color-ink-muted)]"
                            strokeWidth={1.5}
                          />
                        )}
                        <span className="truncate font-medium">
                          {note.title || "Ghi chú chưa có tên"}
                        </span>
                      </span>
                      <span className="shrink-0 text-xs text-[var(--color-ink-muted)]">
                        {note.is_locked ? "Đã khóa" : "Mở"}
                      </span>
                    </Command.Item>
                  ))}
                </Command.Group>
              </>
            )}

            {/* Thu muc */}
            {folders.length > 0 && (
              <>
                <Command.Separator className="my-1.5 h-px bg-[var(--color-border)]" />
                <Command.Group
                  heading="Thư mục"
                  className="[&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:tracking-[0.02em] [&_[cmdk-group-heading]]:text-[var(--color-ink-muted)]"
                >
                  {folders.map((folder) => (
                    <Command.Item
                      key={folder.id}
                      value={`folder-${folder.id}-${folder.name}`}
                      keywords={[folder.name]}
                      onSelect={() =>
                        navigateFilter({ type: "folder", folderId: folder.id })
                      }
                      className={itemClass}
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        <Folder
                          className="h-4 w-4 shrink-0 text-[var(--color-ink-muted)]"
                          strokeWidth={1.5}
                        />
                        <span className="truncate">{folder.name}</span>
                      </span>
                      <span className="shrink-0 text-xs text-[var(--color-ink-muted)]">
                        Thư mục
                      </span>
                    </Command.Item>
                  ))}
                </Command.Group>
              </>
            )}

            {/* Nhan */}
            {tags.length > 0 && (
              <>
                <Command.Separator className="my-1.5 h-px bg-[var(--color-border)]" />
                <Command.Group
                  heading="Nhãn"
                  className="[&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:tracking-[0.02em] [&_[cmdk-group-heading]]:text-[var(--color-ink-muted)]"
                >
                  {tags.map((tag) => (
                    <Command.Item
                      key={tag.id}
                      value={`tag-${tag.id}-${tag.name}`}
                      keywords={[tag.name]}
                      onSelect={() =>
                        navigateFilter({ type: "tag", tagId: tag.id })
                      }
                      className={itemClass}
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        <span
                          aria-hidden="true"
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={getTagDotStyle(tag.color_token)}
                        />
                        <span className="truncate">{tag.name}</span>
                      </span>
                      <span className="shrink-0 text-xs text-[var(--color-ink-muted)]">
                        Nhãn
                      </span>
                    </Command.Item>
                  ))}
                </Command.Group>
              </>
            )}
          </Command.List>

          <div className="flex items-center justify-between border-t border-[var(--color-border)] bg-[var(--color-rail)]/60 px-4 py-2 text-[11px] text-[var(--color-ink-muted)]">
            <div className="flex items-center gap-3">
              <span>
                <kbd className="rounded-[4px] border border-[var(--color-border)] bg-[var(--color-surface)] px-1 py-0.5 font-mono text-[10px]">
                  ↑↓
                </kbd>{" "}
                Di chuyển
              </span>
              <span>
                <kbd className="rounded-[4px] border border-[var(--color-border)] bg-[var(--color-surface)] px-1 py-0.5 font-mono text-[10px]">
                  Enter
                </kbd>{" "}
                Chọn
              </span>
            </div>
            <span>Ctrl+K</span>
          </div>
        </Command>
      </div>
    </div>
  );
}
