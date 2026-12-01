"use client";

import * as React from "react";
import Link from "next/link";
import {
  ChevronDown,
  ChevronRight,
  FileText,
  Folder,
  FolderPlus,
  LogOut,
  Monitor,
  Moon,
  PanelLeftClose,
  Pin,
  Plus,
  Search,
  Settings,
  Sun,
  Tag,
  Trash2,
  Users,
} from "lucide-react";
import type { FolderRecord, ProfileRecord, TagRecord } from "@/types/notes";
import { getTagDotStyle } from "@/components/ui";
import { useTheme } from "./ThemeProvider";

export type WorkspaceFilter =
  | { type: "all" }
  | { type: "pinned" }
  | { type: "shared" }
  | { type: "trash" }
  | { type: "folder"; folderId: string }
  | { type: "tag"; tagId: string };

export interface SidebarCounts {
  all: number;
  pinned: number;
  shared: number;
  trash: number;
  byFolder: Record<string, number>;
  byTag: Record<string, number>;
}

export interface SidebarRailProps {
  profile?: ProfileRecord | null;
  folders: FolderRecord[];
  tags: TagRecord[];
  activeFilter?: WorkspaceFilter;
  counts?: SidebarCounts;
  currentPath?: string;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
  onOpenCommandPalette: () => void;
  onCreateNote?: () => void;
  onSelectFilter?: (filter: WorkspaceFilter) => void;
  onOpenFolderManager?: () => void;
  onOpenTagManager?: () => void;
  onItemNavigate?: () => void;
  onSignOut?: () => void;
  isMobile?: boolean;
}

function isFilterActive(
  active: WorkspaceFilter | undefined,
  target: WorkspaceFilter,
): boolean {
  if (!active || active.type !== target.type) return false;
  if (active.type === "folder" && target.type === "folder") {
    return active.folderId === target.folderId;
  }
  if (active.type === "tag" && target.type === "tag") {
    return active.tagId === target.tagId;
  }
  return true;
}

function buildFilterHref(filter: WorkspaceFilter): string {
  switch (filter.type) {
    case "all":
      return "/notes";
    case "pinned":
      return "/notes?view=pinned";
    case "shared":
      return "/notes?view=shared";
    case "trash":
      return "/notes?view=trash";
    case "folder":
      return `/notes?folder=${encodeURIComponent(filter.folderId)}`;
    case "tag":
      return `/notes?tag=${encodeURIComponent(filter.tagId)}`;
  }
}

/**
 * Thanh dieu huong ben trai (248px Desktop / Drawer Mobile) theo The Quiet Study Desk.
 */
export function SidebarRail({
  profile,
  folders,
  tags,
  activeFilter,
  counts,
  currentPath = "/notes",
  collapsed = false,
  onToggleCollapse,
  onOpenCommandPalette,
  onCreateNote,
  onSelectFilter,
  onOpenFolderManager,
  onOpenTagManager,
  onItemNavigate,
  onSignOut,
  isMobile = false,
}: SidebarRailProps) {
  const { theme, resolvedTheme, setTheme } = useTheme();
  const [foldersExpanded, setFoldersExpanded] = React.useState(true);
  const [tagsExpanded, setTagsExpanded] = React.useState(true);

  if (collapsed && !isMobile) {
    return null;
  }

  const cycleTheme = () => {
    if (theme === "light") setTheme("dark");
    else if (theme === "dark") setTheme("system");
    else setTheme("light");
  };

  const renderNavItem = (
    filter: WorkspaceFilter,
    label: string,
    icon: React.ReactNode,
    count?: number,
  ) => {
    const active =
      currentPath === "/notes" && isFilterActive(activeFilter, filter);
    const baseClasses = [
      "group flex w-full items-center justify-between rounded-[6px] px-2.5 py-2 text-sm font-medium transition-colors duration-150",
      "min-h-[40px] md:min-h-[34px]",
      active
        ? "bg-[var(--color-primary-soft)] text-[var(--color-primary)] font-semibold"
        : "text-[var(--color-ink-secondary)] hover:bg-[var(--color-surface)]/70 hover:text-[var(--color-ink-primary)]",
    ].join(" ");

    const inner = (
      <>
        <span className="flex min-w-0 items-center gap-2.5">
          <span
            className={`shrink-0 ${active ? "text-[var(--color-primary)]" : "text-[var(--color-ink-muted)] group-hover:text-[var(--color-ink-secondary)]"}`}
          >
            {icon}
          </span>
          <span className="truncate">{label}</span>
        </span>
        {typeof count === "number" && count > 0 && (
          <span
            className={`ml-2 shrink-0 text-xs tabular-nums ${
              active
                ? "text-[var(--color-primary)]"
                : "text-[var(--color-ink-muted)]"
            }`}
          >
            {count}
          </span>
        )}
      </>
    );

    if (onSelectFilter) {
      return (
        <button
          type="button"
          onClick={() => {
            onSelectFilter(filter);
            onItemNavigate?.();
          }}
          className={baseClasses}
          aria-current={active ? "page" : undefined}
        >
          {inner}
        </button>
      );
    }

    return (
      <Link
        href={buildFilterHref(filter)}
        onClick={onItemNavigate}
        className={baseClasses}
        aria-current={active ? "page" : undefined}
      >
        {inner}
      </Link>
    );
  };

  const displayName = profile?.display_name || "Người dùng";
  const initials = displayName.trim().slice(0, 1).toUpperCase() || "T";

  return (
    <div className="flex h-full w-full flex-col bg-[var(--color-rail)] text-[var(--color-ink-primary)] select-none">
      {/* Header Workspace & Collapse */}
      <div className="flex h-12 shrink-0 items-center justify-between border-b border-[var(--color-border)] px-3">
        <Link
          href="/notes"
          onClick={onItemNavigate}
          className="flex min-w-0 items-center gap-2 rounded-[6px] px-1 py-1 hover:bg-[var(--color-surface)]/60"
        >
          <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] bg-[var(--color-primary)] text-white">
            <FileText className="h-3.5 w-3.5" strokeWidth={1.5} />
          </span>
          <span className="truncate text-sm font-semibold tracking-tight">
            QuietDesk
          </span>
        </Link>

        {!isMobile && onToggleCollapse && (
          <button
            type="button"
            onClick={onToggleCollapse}
            title="Thu gọn thanh điều hướng (Ctrl+\)"
            aria-label="Thu gọn thanh điều hướng"
            className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] text-[var(--color-ink-muted)] transition-colors hover:bg-[var(--color-surface)] hover:text-[var(--color-ink-primary)]"
          >
            <PanelLeftClose className="h-4 w-4" strokeWidth={1.5} />
          </button>
        )}
      </div>

      {/* Quick Search (Ctrl+K) & New Note */}
      <div className="space-y-2 px-3 pt-3 pb-2">
        <button
          type="button"
          onClick={() => {
            onItemNavigate?.();
            onOpenCommandPalette();
          }}
          className="flex w-full items-center justify-between rounded-[6px] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-2 text-xs text-[var(--color-ink-muted)] transition-colors hover:border-[var(--color-ink-muted)]/50 hover:text-[var(--color-ink-secondary)]"
        >
          <span className="flex items-center gap-2">
            <Search className="h-3.5 w-3.5" strokeWidth={1.5} />
            <span>Tìm nhanh...</span>
          </span>
          <kbd className="rounded-[4px] border border-[var(--color-border)] bg-[var(--color-rail)] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[var(--color-ink-secondary)]">
            Ctrl+K
          </kbd>
        </button>

        {onCreateNote ? (
          <button
            type="button"
            onClick={() => {
              onItemNavigate?.();
              onCreateNote();
            }}
            className="flex w-full items-center justify-center gap-2 rounded-[6px] bg-[var(--color-primary)] px-3 py-2 text-sm font-semibold text-white transition-colors hover:bg-[var(--color-primary-hover)]"
          >
            <Plus className="h-4 w-4" strokeWidth={1.5} />
            <span>Ghi chú mới</span>
          </button>
        ) : (
          <Link
            href="/notes?new=1"
            onClick={onItemNavigate}
            className="flex w-full items-center justify-center gap-2 rounded-[6px] bg-[var(--color-primary)] px-3 py-2 text-sm font-semibold text-white transition-colors hover:bg-[var(--color-primary-hover)]"
          >
            <Plus className="h-4 w-4" strokeWidth={1.5} />
            <span>Ghi chú mới</span>
          </Link>
        )}
      </div>

      {/* Scrollable Navigation Regions */}
      <nav
        aria-label="Điều hướng không gian làm việc"
        className="flex-1 overflow-y-auto px-2.5 py-2 space-y-5"
      >
        {/* Core Views */}
        <div className="space-y-0.5">
          {renderNavItem(
            { type: "all" },
            "Tất cả ghi chú",
            <FileText className="h-4 w-4" strokeWidth={1.5} />,
            counts?.all,
          )}
          {renderNavItem(
            { type: "pinned" },
            "Đã ghim",
            <Pin className="h-4 w-4" strokeWidth={1.5} />,
            counts?.pinned,
          )}
          {renderNavItem(
            { type: "shared" },
            "Chia sẻ với tôi",
            <Users className="h-4 w-4" strokeWidth={1.5} />,
            counts?.shared,
          )}
          {renderNavItem(
            { type: "trash" },
            "Thùng rác",
            <Trash2 className="h-4 w-4" strokeWidth={1.5} />,
            counts?.trash,
          )}
        </div>

        {/* Folders Section */}
        <div>
          <div className="mb-1 flex items-center justify-between px-2">
            <button
              type="button"
              onClick={() => setFoldersExpanded((prev) => !prev)}
              className="flex items-center gap-1 text-xs font-semibold tracking-[0.02em] text-[var(--color-ink-muted)] hover:text-[var(--color-ink-primary)]"
            >
              {foldersExpanded ? (
                <ChevronDown className="h-3.5 w-3.5" strokeWidth={1.5} />
              ) : (
                <ChevronRight className="h-3.5 w-3.5" strokeWidth={1.5} />
              )}
              <span>Thư mục</span>
            </button>
            {onOpenFolderManager && (
              <button
                type="button"
                onClick={() => {
                  onItemNavigate?.();
                  onOpenFolderManager();
                }}
                title="Quản lý thư mục"
                aria-label="Quản lý thư mục"
                className="inline-flex h-6 w-6 items-center justify-center rounded-[4px] text-[var(--color-ink-muted)] hover:bg-[var(--color-surface)] hover:text-[var(--color-ink-primary)]"
              >
                <FolderPlus className="h-3.5 w-3.5" strokeWidth={1.5} />
              </button>
            )}
          </div>

          {foldersExpanded && (
            <div className="space-y-0.5">
              {folders.length === 0 ? (
                <p className="px-2.5 py-1.5 text-xs text-[var(--color-ink-muted)]">
                  Chưa có thư mục
                </p>
              ) : (
                folders.map((folder) => (
                  <React.Fragment key={folder.id}>
                    {renderNavItem(
                      { type: "folder", folderId: folder.id },
                      folder.name,
                      <Folder className="h-4 w-4" strokeWidth={1.5} />,
                      counts?.byFolder[folder.id],
                    )}
                  </React.Fragment>
                ))
              )}
            </div>
          )}
        </div>

        {/* Tags Section */}
        <div>
          <div className="mb-1 flex items-center justify-between px-2">
            <button
              type="button"
              onClick={() => setTagsExpanded((prev) => !prev)}
              className="flex items-center gap-1 text-xs font-semibold tracking-[0.02em] text-[var(--color-ink-muted)] hover:text-[var(--color-ink-primary)]"
            >
              {tagsExpanded ? (
                <ChevronDown className="h-3.5 w-3.5" strokeWidth={1.5} />
              ) : (
                <ChevronRight className="h-3.5 w-3.5" strokeWidth={1.5} />
              )}
              <span>Nhãn</span>
            </button>
            {onOpenTagManager && (
              <button
                type="button"
                onClick={() => {
                  onItemNavigate?.();
                  onOpenTagManager();
                }}
                title="Quản lý nhãn"
                aria-label="Quản lý nhãn"
                className="inline-flex h-6 w-6 items-center justify-center rounded-[4px] text-[var(--color-ink-muted)] hover:bg-[var(--color-surface)] hover:text-[var(--color-ink-primary)]"
              >
                <Tag className="h-3.5 w-3.5" strokeWidth={1.5} />
              </button>
            )}
          </div>

          {tagsExpanded && (
            <div className="space-y-0.5">
              {tags.length === 0 ? (
                <p className="px-2.5 py-1.5 text-xs text-[var(--color-ink-muted)]">
                  Chưa có nhãn
                </p>
              ) : (
                tags.map((tag) => (
                  <React.Fragment key={tag.id}>
                    {renderNavItem(
                      { type: "tag", tagId: tag.id },
                      tag.name,
                      <span
                        aria-hidden="true"
                        className="inline-block h-2.5 w-2.5 rounded-full"
                        style={getTagDotStyle(tag.color_token)}
                      />,
                      counts?.byTag[tag.id],
                    )}
                  </React.Fragment>
                ))
              )}
            </div>
          )}
        </div>
      </nav>

      {/* Footer User & Quick Settings */}
      <div className="shrink-0 border-t border-[var(--color-border)] p-2.5 space-y-1">
        <div className="flex items-center justify-between gap-2 rounded-[6px] px-2 py-1.5">
          <Link
            href="/settings"
            onClick={onItemNavigate}
            className="flex min-w-0 flex-1 items-center gap-2.5 rounded-[6px] hover:opacity-85"
          >
            {profile?.avatar_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={profile.avatar_url}
                alt={displayName}
                className="h-7 w-7 shrink-0 rounded-full border border-[var(--color-border)] object-cover"
              />
            ) : (
              <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--color-primary-soft)] text-xs font-semibold text-[var(--color-primary)]">
                {initials}
              </span>
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-[var(--color-ink-primary)]">
                {displayName}
              </p>
              <p className="truncate text-[11px] text-[var(--color-ink-muted)]">
                {profile?.email ?? "Tài khoản"}
              </p>
            </div>
          </Link>

          <button
            type="button"
            onClick={cycleTheme}
            title={`Giao diện: ${theme === "system" ? "Theo hệ thống" : resolvedTheme === "dark" ? "Tối" : "Sáng"}`}
            aria-label="Đổi chế độ giao diện"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[6px] text-[var(--color-ink-secondary)] hover:bg-[var(--color-surface)] hover:text-[var(--color-ink-primary)]"
          >
            {theme === "system" ? (
              <Monitor className="h-4 w-4" strokeWidth={1.5} />
            ) : resolvedTheme === "dark" ? (
              <Moon className="h-4 w-4" strokeWidth={1.5} />
            ) : (
              <Sun className="h-4 w-4" strokeWidth={1.5} />
            )}
          </button>
        </div>

        <div className="flex items-center gap-1">
          <Link
            href="/settings"
            onClick={onItemNavigate}
            className={[
              "flex flex-1 items-center gap-2 rounded-[6px] px-2.5 py-1.5 text-xs font-medium transition-colors",
              currentPath === "/settings"
                ? "bg-[var(--color-primary-soft)] text-[var(--color-primary)] font-semibold"
                : "text-[var(--color-ink-secondary)] hover:bg-[var(--color-surface)] hover:text-[var(--color-ink-primary)]",
            ].join(" ")}
          >
            <Settings className="h-3.5 w-3.5" strokeWidth={1.5} />
            <span>Cài đặt</span>
          </Link>

          {onSignOut && (
            <button
              type="button"
              onClick={onSignOut}
              title="Đăng xuất"
              aria-label="Đăng xuất"
              className="inline-flex items-center gap-1.5 rounded-[6px] px-2.5 py-1.5 text-xs font-medium text-[var(--color-ink-secondary)] transition-colors hover:bg-[var(--color-danger-soft)] hover:text-[var(--color-danger)]"
            >
              <LogOut className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>Thoát</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
