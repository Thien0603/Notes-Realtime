"use client";

import { useEffect, useRef, useState } from "react";
import type { Editor } from "@tiptap/core";
import {
  ChevronDown,
  Download,
  FileCode2,
  FileText,
  Printer,
} from "lucide-react";
import type { Json, ReadingFontPreference } from "@/types/database";
import { prosemirrorToHtmlDocument } from "@/lib/export/toHtml";
import { prosemirrorToMarkdown } from "@/lib/export/toMarkdown";

export interface ExportMenuProps {
  editor: Editor | null;
  title: string;
  tags?: string[];
  updatedAt?: string | null;
  readingFont?: ReadingFontPreference;
}

function sanitizeFileName(rawTitle: string): string {
  const cleaned = rawTitle
    .trim()
    .replace(/[\\/:*?"<>|]/g, "-")
    .replace(/\s+/g, " ")
    .slice(0, 80);
  return cleaned || "quietdesk-note";
}

function triggerDownload(content: string, fileName: string, mimeType: string) {
  const blob = new Blob([content], { type: `${mimeType};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function ExportMenu({
  editor,
  title,
  tags = [],
  updatedAt,
  readingFont = "sans",
}: ExportMenuProps) {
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

  const getContentJson = (): Json => {
    if (!editor) {
      return { type: "doc", content: [{ type: "paragraph" }] };
    }
    return editor.getJSON() as unknown as Json;
  };

  const handleExportMarkdown = () => {
    const md = prosemirrorToMarkdown(getContentJson(), {
      title,
      tags,
      updatedAt,
      includeFrontmatter: true,
    });
    triggerDownload(md, `${sanitizeFileName(title)}.md`, "text/markdown");
    setOpen(false);
  };

  const handleExportHtml = () => {
    const html = prosemirrorToHtmlDocument(getContentJson(), {
      title,
      tags,
      updatedAt,
      readingFont,
    });
    triggerDownload(html, `${sanitizeFileName(title)}.html`, "text/html");
    setOpen(false);
  };

  const handlePrintPdf = () => {
    setOpen(false);
    window.requestAnimationFrame(() => {
      window.print();
    });
  };

  return (
    <div ref={containerRef} className="relative inline-flex">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="inline-flex h-8 items-center gap-1.5 rounded-[6px] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 text-xs font-medium text-[var(--color-ink-secondary)] transition-colors duration-150 hover:bg-[var(--color-rail)] hover:text-[var(--color-ink-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-primary)]"
      >
        <Download className="h-3.5 w-3.5" strokeWidth={1.5} />
        <span className="hidden sm:inline">Xuất</span>
        <ChevronDown className="h-3 w-3 opacity-70" strokeWidth={1.5} />
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Tùy chọn xuất ghi chú"
          className="absolute right-0 top-full z-40 mt-1.5 w-52 rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface)] p-1 shadow-[0_10px_30px_rgba(24,24,27,0.10),0_1px_3px_rgba(24,24,27,0.06)] dark:shadow-[0_12px_32px_rgba(0,0,0,0.50)]"
        >
          <button
            type="button"
            role="menuitem"
            onClick={handleExportMarkdown}
            className="flex w-full items-center gap-2.5 rounded-[6px] px-2.5 py-2 text-left text-xs font-medium text-[var(--color-ink-primary)] transition-colors hover:bg-[var(--color-rail)]"
          >
            <FileText
              className="h-4 w-4 text-[var(--color-ink-secondary)]"
              strokeWidth={1.5}
            />
            <div>
              <div>Xuất Markdown (.md)</div>
              <div className="text-[11px] font-normal text-[var(--color-ink-muted)]">
                Kèm YAML frontmatter
              </div>
            </div>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={handleExportHtml}
            className="flex w-full items-center gap-2.5 rounded-[6px] px-2.5 py-2 text-left text-xs font-medium text-[var(--color-ink-primary)] transition-colors hover:bg-[var(--color-rail)]"
          >
            <FileCode2
              className="h-4 w-4 text-[var(--color-ink-secondary)]"
              strokeWidth={1.5}
            />
            <div>
              <div>Xuất HTML (.html)</div>
              <div className="text-[11px] font-normal text-[var(--color-ink-muted)]">
                Tài liệu độc lập có CSS
              </div>
            </div>
          </button>

          <div className="my-1 h-px bg-[var(--color-border)]" />

          <button
            type="button"
            role="menuitem"
            onClick={handlePrintPdf}
            className="flex w-full items-center gap-2.5 rounded-[6px] px-2.5 py-2 text-left text-xs font-medium text-[var(--color-ink-primary)] transition-colors hover:bg-[var(--color-rail)]"
          >
            <Printer
              className="h-4 w-4 text-[var(--color-ink-secondary)]"
              strokeWidth={1.5}
            />
            <div>
              <div>In / Xuất PDF</div>
              <div className="text-[11px] font-normal text-[var(--color-ink-muted)]">
                Định dạng giấy sạch đẹp
              </div>
            </div>
          </button>
        </div>
      )}
    </div>
  );
}
