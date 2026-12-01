import type { Json } from "@/types/database";

export interface ExportMarkdownOptions {
  title?: string;
  tags?: string[];
  updatedAt?: string | null;
  includeFrontmatter?: boolean;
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

function wrapInlineCode(text: string): string {
  const matches = text.match(/`+/g);
  let fenceLen = 1;
  if (matches) {
    for (const m of matches) {
      if (m.length >= fenceLen) {
        fenceLen = m.length + 1;
      }
    }
  }
  const fence = "`".repeat(fenceLen);
  const pad = text.startsWith("`") || text.endsWith("`") ? " " : "";
  return `${fence}${pad}${text}${pad}${fence}`;
}

function wrapWithWhitespace(raw: string, prefix: string, suffix: string): string {
  if (!raw.trim()) return raw;
  const leading = raw.match(/^\s*/)?.[0] ?? "";
  const trailing = raw.match(/\s*$/)?.[0] ?? "";
  const core = raw.slice(leading.length, raw.length - trailing.length);
  return `${leading}${prefix}${core}${suffix}${trailing}`;
}

function escapeMarkdownUrl(url: string): string {
  return url.replace(/\(/g, "%28").replace(/\)/g, "%29").replace(/\s+/g, "%20");
}

function renderTextWithMarks(text: string, marks: PMMark[] | undefined): string {
  if (!marks || marks.length === 0) {
    return text;
  }

  let result = text;
  const codeMark = marks.find((m) => m.type === "code");
  if (codeMark) {
    result = wrapInlineCode(result);
  }

  const orderedTypes = ["bold", "italic", "strike", "highlight", "underline"];
  for (const markType of orderedTypes) {
    const hasMark = marks.some((m) => m.type === markType);
    if (!hasMark) continue;

    switch (markType) {
      case "bold":
        result = wrapWithWhitespace(result, "**", "**");
        break;
      case "italic":
        result = wrapWithWhitespace(result, "*", "*");
        break;
      case "strike":
        result = wrapWithWhitespace(result, "~~", "~~");
        break;
      case "highlight":
        result = wrapWithWhitespace(result, "==", "==");
        break;
      case "underline":
        result = wrapWithWhitespace(result, "<u>", "</u>");
        break;
    }
  }

  const linkMark = marks.find((m) => m.type === "link");
  if (linkMark) {
    const href = getStringAttr(linkMark.attrs, "href").trim();
    if (href) {
      const title = getStringAttr(linkMark.attrs, "title").trim();
      const safeHref = escapeMarkdownUrl(href);
      const titlePart = title ? ` ${JSON.stringify(title)}` : "";
      result = `[${result}](${safeHref}${titlePart})`;
    }
  }

  return result;
}

function renderInlineNodes(nodes: PMNode[] | undefined): string {
  if (!nodes || nodes.length === 0) return "";

  return nodes
    .map((node) => {
      if (node.type === "text") {
        return renderTextWithMarks(node.text ?? "", node.marks);
      }
      if (node.type === "hardBreak") {
        return "  \n";
      }
      if (node.type === "image") {
        return renderImageNode(node);
      }
      return renderInlineNodes(node.content);
    })
    .join("");
}

function renderImageNode(node: PMNode): string {
  const src = getStringAttr(node.attrs, "src").trim();
  if (!src) return "";
  const alt = getStringAttr(node.attrs, "alt").replace(/([[\]])/g, "\\$1");
  const title = getStringAttr(node.attrs, "title").trim();
  const titlePart = title ? ` ${JSON.stringify(title)}` : "";
  return `![${alt}](${escapeMarkdownUrl(src)}${titlePart})`;
}

function collectPlainText(nodes: PMNode[] | undefined): string {
  if (!nodes) return "";
  return nodes
    .map((node) => {
      if (node.type === "text") return node.text ?? "";
      if (node.type === "hardBreak") return "\n";
      return collectPlainText(node.content);
    })
    .join("");
}

function indentLines(text: string, firstLinePrefix: string, restLinePrefix: string): string {
  const lines = text.split("\n");
  return lines
    .map((line, index) => {
      const prefix = index === 0 ? firstLinePrefix : restLinePrefix;
      if (line.length === 0 && index > 0) return "";
      return `${prefix}${line}`;
    })
    .join("\n");
}

function renderListItem(item: PMNode, marker: string): string {
  const children = item.content ?? [];
  if (children.length === 0) {
    return marker.trimEnd();
  }

  const renderedBlocks: string[] = [];
  for (const child of children) {
    if (child.type === "paragraph") {
      renderedBlocks.push(renderInlineNodes(child.content));
    } else {
      renderedBlocks.push(renderBlockNode(child));
    }
  }

  const joined = renderedBlocks.filter(Boolean).join("\n\n");
  const indent = " ".repeat(marker.length);
  return indentLines(joined, marker, indent);
}

function renderTable(node: PMNode): string {
  const rows = (node.content ?? []).filter((n) => n.type === "tableRow");
  if (rows.length === 0) return "";

  const matrix: string[][] = rows.map((row) => {
    const cells = (row.content ?? []).filter(
      (c) => c.type === "tableHeader" || c.type === "tableCell",
    );
    return cells.map((cell) => {
      const cellBlocks = (cell.content ?? []).map((b) =>
        b.type === "paragraph" ? renderInlineNodes(b.content) : renderBlockNode(b),
      );
      const raw = cellBlocks.filter(Boolean).join(" ").replace(/\n+/g, "<br>");
      return raw.replace(/\|/g, "\\|").trim();
    });
  });

  const colCount = Math.max(1, ...matrix.map((r) => r.length));
  const normalizeRow = (row: string[]) => {
    const padded = [...row];
    while (padded.length < colCount) padded.push("");
    return `| ${padded.join(" | ")} |`;
  };

  const header = normalizeRow(matrix[0] ?? []);
  const separator = `| ${Array.from({ length: colCount }, () => "---").join(" | ")} |`;
  const body = matrix.slice(1).map(normalizeRow);

  return [header, separator, ...body].join("\n");
}

function renderCodeBlock(node: PMNode): string {
  const language = getStringAttr(node.attrs, "language").trim();
  const code = collectPlainText(node.content);
  const matches = code.match(/`{3,}/g);
  let fenceLen = 3;
  if (matches) {
    for (const m of matches) {
      if (m.length >= fenceLen) {
        fenceLen = m.length + 1;
      }
    }
  }
  const fence = "`".repeat(fenceLen);
  return `${fence}${language}\n${code}\n${fence}`;
}

function renderBlockNode(node: PMNode): string {
  switch (node.type) {
    case "doc": {
      const blocks = (node.content ?? []).map(renderBlockNode).filter(Boolean);
      return blocks.join("\n\n");
    }
    case "paragraph": {
      return renderInlineNodes(node.content);
    }
    case "heading": {
      const level = Math.min(6, Math.max(1, getNumberAttr(node.attrs, "level", 1)));
      const text = renderInlineNodes(node.content).trim();
      return `${"#".repeat(level)} ${text}`;
    }
    case "bulletList": {
      return (node.content ?? [])
        .filter((n) => n.type === "listItem")
        .map((item) => renderListItem(item, "- "))
        .join("\n");
    }
    case "orderedList": {
      const start = getNumberAttr(node.attrs, "start", 1);
      return (node.content ?? [])
        .filter((n) => n.type === "listItem")
        .map((item, idx) => renderListItem(item, `${start + idx}. `))
        .join("\n");
    }
    case "taskList": {
      return (node.content ?? [])
        .filter((n) => n.type === "taskItem")
        .map((item) => {
          const checked = getBooleanAttr(item.attrs, "checked");
          return renderListItem(item, checked ? "- [x] " : "- [ ] ");
        })
        .join("\n");
    }
    case "blockquote": {
      const inner = (node.content ?? []).map(renderBlockNode).filter(Boolean).join("\n\n");
      if (!inner) return ">";
      return inner
        .split("\n")
        .map((line) => (line.length > 0 ? `> ${line}` : ">"))
        .join("\n");
    }
    case "codeBlock": {
      return renderCodeBlock(node);
    }
    case "horizontalRule": {
      return "---";
    }
    case "image": {
      return renderImageNode(node);
    }
    case "table": {
      return renderTable(node);
    }
    default: {
      if (node.content && node.content.length > 0) {
        return node.content.map(renderBlockNode).filter(Boolean).join("\n\n");
      }
      if (typeof node.text === "string") {
        return renderTextWithMarks(node.text, node.marks);
      }
      return "";
    }
  }
}

function buildFrontmatter(options: ExportMarkdownOptions): string {
  const lines: string[] = ["---"];
  let hasField = false;

  if (options.title !== undefined) {
    lines.push(`title: ${JSON.stringify(options.title)}`);
    hasField = true;
  }

  if (options.tags && options.tags.length > 0) {
    lines.push("tags:");
    for (const tag of options.tags) {
      lines.push(`  - ${JSON.stringify(tag)}`);
    }
    hasField = true;
  }

  if (options.updatedAt) {
    lines.push(`updated_at: ${JSON.stringify(options.updatedAt)}`);
    hasField = true;
  }

  if (!hasField) return "";
  lines.push("---");
  return lines.join("\n");
}

/**
 * Chuyển đổi ProseMirror/Tiptap JSON sang chuỗi Markdown sạch kèm YAML frontmatter.
 */
export function prosemirrorToMarkdown(
  content: Json,
  options: ExportMarkdownOptions = {},
): string {
  const root = asPMNode(content);
  const body = root ? renderBlockNode(root).trimEnd() : "";

  const includeFrontmatter = options.includeFrontmatter !== false;
  const frontmatter = includeFrontmatter ? buildFrontmatter(options) : "";

  if (frontmatter && body) {
    return `${frontmatter}\n\n${body}\n`;
  }
  if (frontmatter) {
    return `${frontmatter}\n`;
  }
  return body ? `${body}\n` : "";
}

/**
 * Trích xuất văn bản thuần từ ProseMirror JSON (hỗ trợ đếm từ và fallback FTS).
 */
export function extractPlainTextFromJson(content: Json): string {
  const root = asPMNode(content);
  if (!root) return "";

  const walk = (node: PMNode): string => {
    if (node.type === "text") return node.text ?? "";
    if (node.type === "hardBreak") return " ";
    if (!node.content || node.content.length === 0) return "";
    const joined = node.content.map(walk).join(node.type === "paragraph" ? "" : " ");
    return joined;
  };

  return walk(root).replace(/\s+/g, " ").trim();
}
