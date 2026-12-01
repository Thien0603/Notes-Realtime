import * as Y from "yjs";

export interface ProseMirrorMark {
  type: string;
  attrs?: Record<string, unknown>;
}

export interface ProseMirrorNode {
  type: string;
  attrs?: Record<string, unknown>;
  content?: ProseMirrorNode[];
  marks?: ProseMirrorMark[];
  text?: string;
}

export interface ProseMirrorDoc {
  type: "doc";
  content: ProseMirrorNode[];
}

function appendNodeToYXml(
  parent: Y.XmlFragment | Y.XmlElement,
  node: ProseMirrorNode,
): void {
  if (node.type === "text") {
    const textValue = node.text ?? "";
    const xmlText = new Y.XmlText();
    // Phai gan node vao parent thuoc Y.Doc truoc khi ghi du lieu
    parent.insert(parent.length, [xmlText]);
    const markAttrs: Record<string, Record<string, unknown>> = {};
    if (node.marks && node.marks.length > 0) {
      for (const mark of node.marks) {
        markAttrs[mark.type] = mark.attrs ?? {};
      }
    }
    if (textValue.length > 0) {
      xmlText.insert(
        0,
        textValue,
        Object.keys(markAttrs).length > 0 ? markAttrs : undefined,
      );
    }
    return;
  }

  const xmlElement = new Y.XmlElement(node.type);
  parent.insert(parent.length, [xmlElement]);

  if (node.attrs) {
    for (const [key, val] of Object.entries(node.attrs)) {
      if (val !== undefined && val !== null) {
        xmlElement.setAttribute(key, String(val));
      }
    }
  }

  if (node.content && node.content.length > 0) {
    for (const child of node.content) {
      appendNodeToYXml(xmlElement, child);
    }
  }
}

/**
 * Ma hoa ProseMirror JSON thanh Y.Doc nhi phan tuong thich voi Tiptap Collaboration ('default' XmlFragment).
 */
export function encodeYjsFromProseMirrorJson(doc: ProseMirrorDoc): Uint8Array {
  const ydoc = new Y.Doc();
  const fragment = ydoc.getXmlFragment("default");

  ydoc.transact(() => {
    for (const node of doc.content) {
      appendNodeToYXml(fragment, node);
    }
  });

  return Y.encodeStateAsUpdate(ydoc);
}

/**
 * Trich xuat van ban thuan tu ProseMirror JSON de danh chi muc tim kiem Full-Text Search.
 */
export function extractPlainTextFromJson(node: ProseMirrorNode): string {
  if (node.type === "text") {
    return node.text ?? "";
  }
  if (!node.content || node.content.length === 0) {
    return "";
  }
  const parts = node.content.map(extractPlainTextFromJson).filter(Boolean);
  const blockTypes = new Set([
    "doc",
    "paragraph",
    "heading",
    "blockquote",
    "codeBlock",
    "listItem",
    "taskItem",
    "tableRow",
  ]);
  return parts.join(blockTypes.has(node.type) ? "\n" : " ").trim();
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'");
}

function stripUnsafeHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?>[\s\S]*?<\/style>/gi, "")
    .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/javascript:/gi, "");
}

/**
 * Chuyen doi HTML tu Summernote (v1) sang ProseMirror JSON an toan (loai bo script/XSS).
 */
export function htmlToProseMirrorJson(rawHtml: string | null | undefined): ProseMirrorDoc {
  const cleanHtml = stripUnsafeHtml(rawHtml ?? "").trim();
  if (!cleanHtml) {
    return {
      type: "doc",
      content: [{ type: "paragraph" }],
    };
  }

  const content: ProseMirrorNode[] = [];
  const blockRegex =
    /<(h[1-3]|p|blockquote|pre|ul|ol)\b[^>]*>([\s\S]*?)<\/\1>/gi;

  let match: RegExpExecArray | null;
  let lastIndex = 0;

  while ((match = blockRegex.exec(cleanHtml)) !== null) {
    const leadingText = decodeHtmlEntities(
      cleanHtml.slice(lastIndex, match.index).replace(/<[^>]+>/g, " "),
    ).trim();
    if (leadingText) {
      content.push({
        type: "paragraph",
        content: [{ type: "text", text: leadingText }],
      });
    }

    const tag = (match[1] ?? "p").toLowerCase();
    const inner = match[2] ?? "";

    if (tag === "h1" || tag === "h2" || tag === "h3") {
      const text = decodeHtmlEntities(inner.replace(/<[^>]+>/g, "")).trim();
      if (text) {
        content.push({
          type: "heading",
          attrs: { level: Number(tag[1]) },
          content: [{ type: "text", text }],
        });
      }
    } else if (tag === "ul" || tag === "ol") {
      const items: ProseMirrorNode[] = [];
      const liRegex = /<li\b[^>]*>([\s\S]*?)<\/li>/gi;
      let liMatch: RegExpExecArray | null;
      while ((liMatch = liRegex.exec(inner)) !== null) {
        const itemText = decodeHtmlEntities(
          (liMatch[1] ?? "").replace(/<[^>]+>/g, ""),
        ).trim();
        if (itemText) {
          items.push({
            type: "listItem",
            content: [
              {
                type: "paragraph",
                content: [{ type: "text", text: itemText }],
              },
            ],
          });
        }
      }
      if (items.length > 0) {
        content.push({
          type: tag === "ul" ? "bulletList" : "orderedList",
          content: items,
        });
      }
    } else if (tag === "pre") {
      const codeText = decodeHtmlEntities(inner.replace(/<[^>]+>/g, ""));
      content.push({
        type: "codeBlock",
        attrs: { language: "plaintext" },
        content: codeText ? [{ type: "text", text: codeText }] : [],
      });
    } else if (tag === "blockquote") {
      const quoteText = decodeHtmlEntities(inner.replace(/<[^>]+>/g, "")).trim();
      if (quoteText) {
        content.push({
          type: "blockquote",
          content: [
            {
              type: "paragraph",
              content: [{ type: "text", text: quoteText }],
            },
          ],
        });
      }
    } else {
      const text = decodeHtmlEntities(
        inner.replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, ""),
      ).trim();
      if (text) {
        content.push({
          type: "paragraph",
          content: [{ type: "text", text }],
        });
      }
    }

    lastIndex = match.index + match[0].length;
  }

  const trailingText = decodeHtmlEntities(
    cleanHtml
      .slice(lastIndex)
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<[^>]+>/g, " "),
  ).trim();
  if (trailingText) {
    content.push({
      type: "paragraph",
      content: [{ type: "text", text: trailingText }],
    });
  }

  if (content.length === 0) {
    content.push({ type: "paragraph" });
  }

  return {
    type: "doc",
    content,
  };
}
