"use client";

import { useState } from "react";
import type { Editor } from "@tiptap/core";
import { useEditorState } from "@tiptap/react";
import { BubbleMenu } from "@tiptap/react/menus";
import {
  Bold,
  Check,
  Code,
  Highlighter,
  Italic,
  Link2,
  Strikethrough,
  Unlink,
  X,
} from "lucide-react";

export interface BubbleToolbarProps {
  editor: Editor | null;
}

function normalizeInputUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^javascript:/i.test(trimmed) || /^vbscript:/i.test(trimmed) || /^data:/i.test(trimmed)) {
    return null;
  }
  if (
    trimmed.startsWith("http://") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("mailto:") ||
    trimmed.startsWith("/") ||
    trimmed.startsWith("#")
  ) {
    return trimmed;
  }
  return `https://${trimmed}`;
}

export function BubbleToolbar({ editor }: BubbleToolbarProps) {
  const [linkEditing, setLinkEditing] = useState(false);
  const [linkInput, setLinkInput] = useState("");
  const [linkError, setLinkError] = useState<string | null>(null);

  const activeState = useEditorState({
    editor,
    selector: ({ editor: instance }) => {
      if (!instance) {
        return {
          bold: false,
          italic: false,
          strike: false,
          code: false,
          highlight: false,
          link: false,
          linkHref: "",
        };
      }
      return {
        bold: instance.isActive("bold"),
        italic: instance.isActive("italic"),
        strike: instance.isActive("strike"),
        code: instance.isActive("code"),
        highlight: instance.isActive("highlight"),
        link: instance.isActive("link"),
        linkHref: String(instance.getAttributes("link").href ?? ""),
      };
    },
  });

  if (!editor) return null;

  const openLinkEditor = () => {
    setLinkInput(activeState?.linkHref ?? "");
    setLinkError(null);
    setLinkEditing(true);
  };

  const applyLink = () => {
    const trimmed = linkInput.trim();
    if (!trimmed) {
      editor.chain().focus().unsetLink().run();
      setLinkEditing(false);
      setLinkError(null);
      return;
    }

    const safeUrl = normalizeInputUrl(trimmed);
    if (!safeUrl) {
      setLinkError("URL không hợp lệ");
      return;
    }

    editor.chain().focus().extendMarkRange("link").setLink({ href: safeUrl }).run();
    setLinkEditing(false);
    setLinkError(null);
  };

  const buttonClass = (active: boolean) =>
    `inline-flex h-7 w-7 items-center justify-center rounded-[6px] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--color-primary)] ${
      active
        ? "bg-[var(--color-primary-soft)] text-[var(--color-primary)]"
        : "text-[var(--color-ink-secondary)] hover:bg-[var(--color-rail)] hover:text-[var(--color-ink-primary)]"
    }`;

  return (
    <BubbleMenu
      editor={editor}
      pluginKey="tdtu-bubble-toolbar"
      options={{
        placement: "top",
        offset: 8,
        onHide: () => {
          setLinkEditing(false);
          setLinkError(null);
        },
      }}
      shouldShow={({ editor: currentEditor, state }) => {
        if (!currentEditor.isEditable) return false;
        if (state.selection.empty) return false;
        if (currentEditor.isActive("codeBlock") || currentEditor.isActive("image")) {
          return false;
        }
        return true;
      }}
    >
      <div
        role="toolbar"
        aria-label="Định dạng văn bản"
        className="flex items-center gap-0.5 rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface)] p-1 shadow-[0_10px_30px_rgba(24,24,27,0.10),0_1px_3px_rgba(24,24,27,0.06)] dark:shadow-[0_12px_32px_rgba(0,0,0,0.50)]"
      >
        {linkEditing ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              applyLink();
            }}
            className="flex items-center gap-1 px-1"
          >
            <input
              type="text"
              value={linkInput}
              onChange={(e) => {
                setLinkInput(e.target.value);
                setLinkError(null);
              }}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  e.preventDefault();
                  setLinkEditing(false);
                  editor.chain().focus().run();
                }
              }}
              placeholder="https://..."
              autoFocus
              aria-label="Đường dẫn liên kết"
              className="h-7 w-48 rounded-[6px] border border-[var(--color-border)] bg-[var(--color-canvas)] px-2 text-xs text-[var(--color-ink-primary)] placeholder:text-[var(--color-ink-muted)] focus:border-[var(--color-primary)] focus:outline-none"
            />
            {linkError && (
              <span className="text-[11px] font-medium text-[var(--color-danger)]">
                {linkError}
              </span>
            )}
            <button
              type="submit"
              title="Áp dụng liên kết"
              aria-label="Áp dụng liên kết"
              className="inline-flex h-7 w-7 items-center justify-center rounded-[6px] bg-[var(--color-primary)] text-white hover:bg-[var(--color-primary-hover)]"
            >
              <Check className="h-3.5 w-3.5" strokeWidth={1.75} />
            </button>
            {activeState?.link && (
              <button
                type="button"
                title="Gỡ liên kết"
                aria-label="Gỡ liên kết"
                onClick={() => {
                  editor.chain().focus().unsetLink().run();
                  setLinkEditing(false);
                }}
                className="inline-flex h-7 w-7 items-center justify-center rounded-[6px] text-[var(--color-danger)] hover:bg-[var(--color-rail)]"
              >
                <Unlink className="h-3.5 w-3.5" strokeWidth={1.5} />
              </button>
            )}
            <button
              type="button"
              title="Đóng"
              aria-label="Đóng"
              onClick={() => {
                setLinkEditing(false);
                editor.chain().focus().run();
              }}
              className="inline-flex h-7 w-7 items-center justify-center rounded-[6px] text-[var(--color-ink-muted)] hover:bg-[var(--color-rail)]"
            >
              <X className="h-3.5 w-3.5" strokeWidth={1.5} />
            </button>
          </form>
        ) : (
          <>
            <button
              type="button"
              onClick={() => editor.chain().focus().toggleBold().run()}
              aria-label="In đậm"
              aria-pressed={Boolean(activeState?.bold)}
              title="In đậm (Ctrl+B)"
              className={buttonClass(Boolean(activeState?.bold))}
            >
              <Bold className="h-3.5 w-3.5" strokeWidth={1.75} />
            </button>

            <button
              type="button"
              onClick={() => editor.chain().focus().toggleItalic().run()}
              aria-label="In nghiêng"
              aria-pressed={Boolean(activeState?.italic)}
              title="In nghiêng (Ctrl+I)"
              className={buttonClass(Boolean(activeState?.italic))}
            >
              <Italic className="h-3.5 w-3.5" strokeWidth={1.75} />
            </button>

            <button
              type="button"
              onClick={() => editor.chain().focus().toggleStrike().run()}
              aria-label="Gạch ngang"
              aria-pressed={Boolean(activeState?.strike)}
              title="Gạch ngang"
              className={buttonClass(Boolean(activeState?.strike))}
            >
              <Strikethrough className="h-3.5 w-3.5" strokeWidth={1.5} />
            </button>

            <button
              type="button"
              onClick={() => editor.chain().focus().toggleCode().run()}
              aria-label="Mã nội dòng"
              aria-pressed={Boolean(activeState?.code)}
              title="Mã nội dòng"
              className={buttonClass(Boolean(activeState?.code))}
            >
              <Code className="h-3.5 w-3.5" strokeWidth={1.5} />
            </button>

            <button
              type="button"
              onClick={() => editor.chain().focus().toggleHighlight().run()}
              aria-label="Tô sáng"
              aria-pressed={Boolean(activeState?.highlight)}
              title="Tô sáng"
              className={buttonClass(Boolean(activeState?.highlight))}
            >
              <Highlighter className="h-3.5 w-3.5" strokeWidth={1.5} />
            </button>

            <span
              className="mx-0.5 h-4 w-px bg-[var(--color-border)]"
              aria-hidden="true"
            />

            <button
              type="button"
              onClick={openLinkEditor}
              aria-label="Chèn liên kết"
              aria-pressed={Boolean(activeState?.link)}
              title="Chèn liên kết"
              className={buttonClass(Boolean(activeState?.link))}
            >
              <Link2 className="h-3.5 w-3.5" strokeWidth={1.5} />
            </button>
          </>
        )}
      </div>
    </BubbleMenu>
  );
}
