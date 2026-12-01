import type { Json, ReadingFontPreference } from "@/types/database";

export interface ExportHtmlOptions {
  title?: string;
  tags?: string[];
  updatedAt?: string | null;
  readingFont?: ReadingFontPreference;
}

interface PMMark {
  type: string;
  attrs?: Record<string, unknown>;
}

interface PMNode {
  type: string;
  attrs?: Record<string, unknown>;
  content?: PMNode[];
  marks?: PMMark[];
  text?: string;
}

const SAFE_IMAGE_DATA_URI =
  /^data:image\/(?:png|jpeg|jpg|webp|gif);base64,[a-zA-Z0-9+/=]+$/i;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asPMNode(value: unknown): PMNode | null {
  if (!isRecord(value) || typeof value.type !== "string") {
    return null;
  }
  const content = Array.isArray(value.content)
    ? value.content.map(asPMNode).filter((n): n is PMNode => n !== null)
    : undefined;
  const marks = Array.isArray(value.marks)
    ? value.marks
        .filter((m): m is Record<string, unknown> => isRecord(m) && typeof m.type === "string")
        .map((m) => ({
          type: m.type as string,
          attrs: isRecord(m.attrs) ? m.attrs : undefined,
        }))
    : undefined;

  return {
    type: value.type,
    attrs: isRecord(value.attrs) ? value.attrs : undefined,
    content,
    marks,
    text: typeof value.text === "string" ? value.text : undefined,
  };
}

/**
 * Escape các ký tự HTML đặc biệt để chống XSS khi xuất hoặc xem trước HTML.
 */
export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Kiểm tra và làm sạch URL, chặn javascript:, vbscript:, data:text/html, svg+xml...
 */
export function sanitizeUrl(
  rawUrl: unknown,
  allowImageDataUri = false,
): string | null {
  if (typeof rawUrl !== "string") return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  // Loại bỏ ký tự điều khiển ẩn thường dùng để lách parser
  const normalized = trimmed.replace(/[\u0000-\u0020\u007f]+/g, "");

  if (
    normalized.startsWith("/") ||
    normalized.startsWith("#") ||
    normalized.startsWith("./") ||
    normalized.startsWith("../")
  ) {
    return trimmed;
  }

  if (allowImageDataUri && SAFE_IMAGE_DATA_URI.test(normalized)) {
    return trimmed;
  }

  try {
    const parsed = new URL(normalized);
    if (
      parsed.protocol === "http:" ||
      parsed.protocol === "https:" ||
      parsed.protocol === "mailto:"
    ) {
      return trimmed;
    }
    return null;
  } catch {
    return null;
  }
}

function getStringAttr(attrs: Record<string, unknown> | undefined, key: string): string {
  const val = attrs?.[key];
  return typeof val === "string" ? val : "";
}

function getNumberAttr(
  attrs: Record<string, unknown> | undefined,
  key: string,
  fallback: number,
): number {
  const val = attrs?.[key];
  return typeof val === "number" && Number.isFinite(val) ? val : fallback;
}

function getBooleanAttr(attrs: Record<string, unknown> | undefined, key: string): boolean {
  return attrs?.[key] === true;
}

function renderTextNode(text: string, marks: PMMark[] | undefined): string {
  let html = escapeHtml(text);
  if (!marks || marks.length === 0) {
    return html;
  }

  for (const mark of marks) {
    switch (mark.type) {
      case "code":
        html = `<code>${html}</code>`;
        break;
      case "bold":
        html = `<strong>${html}</strong>`;
        break;
      case "italic":
        html = `<em>${html}</em>`;
        break;
      case "strike":
        html = `<del>${html}</del>`;
        break;
      case "underline":
        html = `<u>${html}</u>`;
        break;
      case "highlight":
        html = `<mark>${html}</mark>`;
        break;
      case "link": {
        const safeHref = sanitizeUrl(mark.attrs?.href, false);
        if (safeHref) {
          const title = getStringAttr(mark.attrs, "title").trim();
          const titleAttr = title ? ` title="${escapeHtml(title)}"` : "";
          html = `<a href="${escapeHtml(safeHref)}" target="_blank" rel="noopener noreferrer nofollow"${titleAttr}>${html}</a>`;
        }
        break;
      }
      default:
        break;
    }
  }

  return html;
}

function renderImageHtml(node: PMNode): string {
  const safeSrc = sanitizeUrl(node.attrs?.src, true);
  if (!safeSrc) return "";
  const alt = escapeHtml(getStringAttr(node.attrs, "alt"));
  const title = getStringAttr(node.attrs, "title").trim();
  const titleAttr = title ? ` title="${escapeHtml(title)}"` : "";
  return `<figure class="note-figure"><img src="${escapeHtml(safeSrc)}" alt="${alt}"${titleAttr} loading="lazy" /></figure>`;
}

function renderChildrenHtml(nodes: PMNode[] | undefined): string {
  if (!nodes || nodes.length === 0) return "";
  return nodes.map(renderNodeHtml).join("");
}

function renderNodeHtml(node: PMNode): string {
  switch (node.type) {
    case "doc":
      return renderChildrenHtml(node.content);
    case "text":
      return renderTextNode(node.text ?? "", node.marks);
    case "hardBreak":
      return "<br />";
    case "paragraph": {
      const inner = renderChildrenHtml(node.content);
      return `<p>${inner || "&nbsp;"}</p>`;
    }
    case "heading": {
      const level = Math.min(6, Math.max(1, getNumberAttr(node.attrs, "level", 1)));
      const inner = renderChildrenHtml(node.content);
      return `<h${level}>${inner}</h${level}>`;
    }
    case "bulletList":
      return `<ul>${renderChildrenHtml(node.content)}</ul>`;
    case "orderedList": {
      const start = getNumberAttr(node.attrs, "start", 1);
      const startAttr = start !== 1 ? ` start="${start}"` : "";
      return `<ol${startAttr}>${renderChildrenHtml(node.content)}</ol>`;
    }
    case "listItem":
      return `<li>${renderChildrenHtml(node.content)}</li>`;
    case "taskList":
      return `<ul class="task-list">${renderChildrenHtml(node.content)}</ul>`;
    case "taskItem": {
      const checked = getBooleanAttr(node.attrs, "checked");
      const checkedAttr = checked ? ' checked="checked"' : "";
      return `<li class="task-item" data-checked="${checked ? "true" : "false"}"><input type="checkbox" disabled="disabled"${checkedAttr} /><div>${renderChildrenHtml(node.content)}</div></li>`;
    }
    case "blockquote":
      return `<blockquote>${renderChildrenHtml(node.content)}</blockquote>`;
    case "codeBlock": {
      const rawLang = getStringAttr(node.attrs, "language")
        .trim()
        .replace(/[^a-zA-Z0-9_+-]/g, "");
      const classAttr = rawLang ? ` class="language-${escapeHtml(rawLang)}"` : "";
      const codeText = (node.content ?? [])
        .map((c) => (c.type === "text" ? c.text ?? "" : ""))
        .join("");
      return `<pre><code${classAttr}>${escapeHtml(codeText)}</code></pre>`;
    }
    case "horizontalRule":
      return "<hr />";
    case "image":
      return renderImageHtml(node);
    case "table":
      return `<div class="table-wrap"><table><tbody>${renderChildrenHtml(node.content)}</tbody></table></div>`;
    case "tableRow":
      return `<tr>${renderChildrenHtml(node.content)}</tr>`;
    case "tableHeader": {
      const colspan = getNumberAttr(node.attrs, "colspan", 1);
      const rowspan = getNumberAttr(node.attrs, "rowspan", 1);
      const spanAttrs =
        (colspan > 1 ? ` colspan="${colspan}"` : "") +
        (rowspan > 1 ? ` rowspan="${rowspan}"` : "");
      return `<th${spanAttrs}>${renderChildrenHtml(node.content)}</th>`;
    }
    case "tableCell": {
      const colspan = getNumberAttr(node.attrs, "colspan", 1);
      const rowspan = getNumberAttr(node.attrs, "rowspan", 1);
      const spanAttrs =
        (colspan > 1 ? ` colspan="${colspan}"` : "") +
        (rowspan > 1 ? ` rowspan="${rowspan}"` : "");
      return `<td${spanAttrs}>${renderChildrenHtml(node.content)}</td>`;
    }
    default:
      return renderChildrenHtml(node.content);
  }
}

/**
 * Chuyển đổi ProseMirror JSON sang HTML fragment sạch, đã escape chống XSS.
 */
export function prosemirrorToHtmlFragment(content: Json): string {
  const root = asPMNode(content);
  if (!root) return "";
  return renderNodeHtml(root);
}

/**
 * Chuyển đổi ProseMirror JSON sang tài liệu HTML5 độc lập kèm CSS đọc & in ấn tinh gọn.
 */
export function prosemirrorToHtmlDocument(
  content: Json,
  options: ExportHtmlOptions = {},
): string {
  const title = options.title?.trim() || "Ghi chú không tiêu đề";
  const escapedTitle = escapeHtml(title);
  const bodyHtml = prosemirrorToHtmlFragment(content);
  const useSerif = options.readingFont === "serif";

  const tagsHtml =
    options.tags && options.tags.length > 0
      ? `<div class="tags">${options.tags
          .map((t) => `<span class="tag">${escapeHtml(t)}</span>`)
          .join("")}</div>`
      : "";

  const updatedHtml = options.updatedAt
    ? `<time class="updated-at">${escapeHtml(options.updatedAt)}</time>`
    : "";

  const bodyFont = useSerif
    ? '"Literata", Georgia, serif'
    : '"Be Vietnam Pro", ui-sans-serif, system-ui, -apple-system, sans-serif';

  return `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapedTitle} — QuietDesk</title>
  <style>
    :root {
      color-scheme: light;
      --bg: #FAF9F6;
      --surface: #FFFFFF;
      --ink: #18181B;
      --muted: #52525B;
      --border: #E4E2DC;
      --accent: #2554C7;
      --accent-soft: #EAF0FC;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 40px 20px 80px;
      background: var(--bg);
      color: var(--ink);
      font-family: ${bodyFont};
      font-size: 16px;
      line-height: 1.7;
      -webkit-font-smoothing: antialiased;
    }
    main {
      max-width: 70ch;
      margin: 0 auto;
    }
    header.doc-header {
      border-bottom: 1px solid var(--border);
      padding-bottom: 16px;
      margin-bottom: 28px;
    }
    h1.doc-title {
      font-family: "Be Vietnam Pro", ui-sans-serif, system-ui, sans-serif;
      font-size: 1.75rem;
      font-weight: 700;
      line-height: 1.25;
      letter-spacing: -0.02em;
      margin: 0 0 10px;
    }
    .doc-meta {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 10px;
      color: var(--muted);
      font-size: 0.8125rem;
    }
    .tags { display: flex; flex-wrap: wrap; gap: 6px; }
    .tag {
      display: inline-block;
      padding: 2px 10px;
      border-radius: 9999px;
      background: var(--accent-soft);
      color: var(--accent);
      font-size: 0.75rem;
      font-weight: 600;
    }
    article h1, article h2, article h3, article h4 {
      font-family: "Be Vietnam Pro", ui-sans-serif, system-ui, sans-serif;
      line-height: 1.35;
      margin-top: 1.6em;
      margin-bottom: 0.5em;
      letter-spacing: -0.01em;
    }
    article h1 { font-size: 1.5rem; }
    article h2 { font-size: 1.25rem; }
    article h3 { font-size: 1.0625rem; }
    article p { margin: 0 0 0.9em; }
    article a { color: var(--accent); text-decoration: underline; text-underline-offset: 3px; }
    article code {
      font-family: "JetBrains Mono", ui-monospace, SFMono-Regular, monospace;
      font-size: 0.875em;
      background: #F2F0EB;
      padding: 2px 5px;
      border-radius: 4px;
    }
    article pre {
      background: #F2F0EB;
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 14px 16px;
      overflow-x: auto;
      margin: 1.2em 0;
    }
    article pre code {
      background: transparent;
      padding: 0;
      font-size: 0.875rem;
      line-height: 1.55;
    }
    article blockquote {
      margin: 1.2em 0;
      padding: 10px 16px;
      border-left: 3px solid var(--accent);
      background: var(--accent-soft);
      border-radius: 0 8px 8px 0;
      color: var(--ink);
    }
    article blockquote p:last-child { margin-bottom: 0; }
    article ul, article ol { padding-left: 1.5em; margin: 0 0 1em; }
    article ul.task-list { list-style: none; padding-left: 0; }
    article li.task-item {
      display: flex;
      align-items: flex-start;
      gap: 8px;
      margin-bottom: 6px;
    }
    article li.task-item input[type="checkbox"] {
      margin-top: 5px;
      accent-color: var(--accent);
    }
    article li.task-item[data-checked="true"] > div {
      text-decoration: line-through;
      color: var(--muted);
    }
    article hr {
      border: 0;
      border-top: 1px solid var(--border);
      margin: 1.8em 0;
    }
    .table-wrap { overflow-x: auto; margin: 1.2em 0; }
    article table {
      width: 100%;
      border-collapse: collapse;
      font-size: 0.9375rem;
    }
    article th, article td {
      border: 1px solid var(--border);
      padding: 8px 12px;
      text-align: left;
      vertical-align: top;
    }
    article th {
      background: #F2F0EB;
      font-weight: 600;
    }
    .note-figure { margin: 1.2em 0; }
    .note-figure img {
      max-width: 100%;
      height: auto;
      border-radius: 10px;
      border: 1px solid var(--border);
      display: block;
    }
    mark {
      background: #FEF08A;
      color: inherit;
      padding: 0 2px;
      border-radius: 3px;
    }
    @media print {
      @page { margin: 16mm; }
      body {
        background: #FFFFFF;
        padding: 0;
        font-size: 11pt;
      }
      main { max-width: 100%; }
      article pre, article blockquote { break-inside: avoid; }
      a { text-decoration: none; color: inherit; }
    }
  </style>
</head>
<body>
  <main>
    <header class="doc-header">
      <h1 class="doc-title">${escapedTitle}</h1>
      <div class="doc-meta">
        ${updatedHtml}
        ${tagsHtml}
      </div>
    </header>
    <article>
      ${bodyHtml}
    </article>
  </main>
</body>
</html>
`;
}
