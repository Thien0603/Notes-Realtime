"use client";

import * as React from "react";
import { Menu, PanelLeftOpen, Plus, Search } from "lucide-react";
import type {
  FolderRecord,
  NoteRecord,
  ProfileRecord,
  TagRecord,
} from "@/types/notes";
import { CommandPalette } from "@/components/command-palette";
import { MobileDrawer } from "./MobileDrawer";
import {
  SidebarRail,
  type SidebarCounts,
  type WorkspaceFilter,
} from "./SidebarRail";

const SIDEBAR_COLLAPSED_KEY = "tdtu-notes-sidebar-collapsed";

export interface AppShellProps {
  profile?: ProfileRecord | null;
  folders: FolderRecord[];
  tags: TagRecord[];
  notes?: NoteRecord[];
  activeFilter?: WorkspaceFilter;
  counts?: SidebarCounts;
  currentPath?: string;
  mobileTitle?: string;
  onCreateNote?: () => void;
  onSelectFilter?: (filter: WorkspaceFilter) => void;
  onOpenFolderManager?: () => void;
  onOpenTagManager?: () => void;
  onSignOut?: () => void;
  children: React.ReactNode;
}

/**
 * Khung khong gian 3 vung thich ung (Navigation Rail + Main Canvas + Command Palette).
 * Ho tro Ctrl+K mo bang lenh va Ctrl+\ thu gon sidebar tren Desktop.
 */
export function AppShell({
  profile,
  folders,
  tags,
  notes = [],
  activeFilter,
  counts,
  currentPath = "/notes",
  mobileTitle = "QuietDesk",
  onCreateNote,
  onSelectFilter,
  onOpenFolderManager,
  onOpenTagManager,
  onSignOut,
  children,
}: AppShellProps) {
  const [sidebarCollapsed, setSidebarCollapsed] = React.useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);
  const [commandOpen, setCommandOpen] = React.useState(false);

  React.useEffect(() => {
    try {
      const saved = window.localStorage.getItem(SIDEBAR_COLLAPSED_KEY);
      if (saved === "true") {
        setSidebarCollapsed(true);
      }
    } catch {
      // Bo qua neu khong doc duoc localStorage
    }
  }, []);

  const toggleSidebar = React.useCallback(() => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(next));
      } catch {
        // Bo qua loi storage
      }
      return next;
    });
  }, []);

  React.useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const isMod = event.ctrlKey || event.metaKey;
      if (!isMod) return;

      if (event.key.toLowerCase() === "k") {
        event.preventDefault();
        setCommandOpen((prev) => !prev);
      } else if (event.key === "\\") {
        event.preventDefault();
        toggleSidebar();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [toggleSidebar]);

  return (
    <div className="flex min-h-screen bg-[var(--color-canvas)] text-[var(--color-ink-primary)]">
      {/* Desktop Navigation Rail */}
      <aside
        data-sidebar-rail="true"
        className={[
          "no-print hidden md:block shrink-0 border-r border-[var(--color-border)] bg-[var(--color-rail)]",
          "transition-[width] duration-150 [transition-timing-function:var(--ease-desk)] overflow-hidden",
          sidebarCollapsed ? "w-0 border-r-0" : "w-[var(--sidebar-width)]",
        ].join(" ")}
      >
        <div className="sticky top-0 h-screen w-[var(--sidebar-width)]">
          <SidebarRail
            profile={profile}
            folders={folders}
            tags={tags}
            activeFilter={activeFilter}
            counts={counts}
            currentPath={currentPath}
            collapsed={sidebarCollapsed}
            onToggleCollapse={toggleSidebar}
            onOpenCommandPalette={() => setCommandOpen(true)}
            onCreateNote={onCreateNote}
            onSelectFilter={onSelectFilter}
            onOpenFolderManager={onOpenFolderManager}
            onOpenTagManager={onOpenTagManager}
            onSignOut={onSignOut}
          />
        </div>
      </aside>

      {/* Mobile Slide-Over Drawer */}
      <MobileDrawer
        open={mobileMenuOpen}
        onOpenChange={setMobileMenuOpen}
        profile={profile}
        folders={folders}
        tags={tags}
        activeFilter={activeFilter}
        counts={counts}
        currentPath={currentPath}
        onOpenCommandPalette={() => setCommandOpen(true)}
        onCreateNote={onCreateNote}
        onSelectFilter={onSelectFilter}
        onOpenFolderManager={onOpenFolderManager}
        onOpenTagManager={onOpenTagManager}
        onSignOut={onSignOut}
      />

      {/* Main Content Pane */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile Top Bar */}
        <header
          data-mobile-topbar="true"
          className="no-print sticky top-0 z-30 flex h-12 items-center justify-between border-b border-[var(--color-border)] bg-[var(--color-canvas)]/95 px-3 backdrop-blur-sm md:hidden"
        >
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Mở thanh điều hướng"
              className="inline-flex h-11 w-11 items-center justify-center rounded-[6px] text-[var(--color-ink-secondary)] hover:bg-[var(--color-rail)] hover:text-[var(--color-ink-primary)]"
            >
              <Menu className="h-5 w-5" strokeWidth={1.5} />
            </button>
            <span className="truncate text-sm font-semibold">{mobileTitle}</span>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              aria-label="Mở bảng lệnh nhanh"
              className="inline-flex h-11 w-11 items-center justify-center rounded-[6px] text-[var(--color-ink-secondary)] hover:bg-[var(--color-rail)] hover:text-[var(--color-ink-primary)]"
            >
              <Search className="h-4 w-4" strokeWidth={1.5} />
            </button>
            {onCreateNote && (
              <button
                type="button"
                onClick={onCreateNote}
                aria-label="Tạo ghi chú mới"
                className="inline-flex h-9 w-9 items-center justify-center rounded-[6px] bg-[var(--color-primary)] text-white hover:bg-[var(--color-primary-hover)]"
              >
                <Plus className="h-4 w-4" strokeWidth={1.5} />
              </button>
            )}
          </div>
        </header>

        {/* Desktop Sidebar Expand Floating Trigger when collapsed */}
        {sidebarCollapsed && (
          <div className="no-print hidden md:flex items-center gap-2 px-4 pt-3">
            <button
              type="button"
              onClick={toggleSidebar}
              title="Mở thanh điều hướng (Ctrl+\)"
              aria-label="Mở thanh điều hướng"
              className="inline-flex h-8 items-center gap-1.5 rounded-[6px] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 text-xs font-medium text-[var(--color-ink-secondary)] hover:bg-[var(--color-rail)] hover:text-[var(--color-ink-primary)]"
            >
              <PanelLeftOpen className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>Menu</span>
            </button>
          </div>
        )}

        <main className="flex-1 min-w-0">{children}</main>
      </div>

      {/* Command Palette Ctrl+K */}
      <CommandPalette
        open={commandOpen}
        onOpenChange={setCommandOpen}
        notes={notes}
        folders={folders}
        tags={tags}
        onCreateNote={onCreateNote}
        onSelectFilter={onSelectFilter}
      />
    </div>
  );
}
