import { describe, expect, it } from "vitest";
import type { Json } from "@/types/database";
import {
  extractPlainTextFromJson,
  prosemirrorToMarkdown,
} from "@/lib/export/toMarkdown";
import {
  escapeHtml,
  prosemirrorToHtmlDocument,
  prosemirrorToHtmlFragment,
  sanitizeUrl,
} from "@/lib/export/toHtml";

const SAMPLE_DOC: Json = {
  type: "doc",
  content: [
    {
      type: "heading",
      attrs: { level: 1 },
      content: [{ type: "text", text: "Tài liệu Kiến trúc Hệ thống" }],
    },
    {
      type: "paragraph",
      content: [
        { type: "text", text: "Chữ " },
        { type: "text", text: "đậm", marks: [{ type: "bold" }] },
        { type: "text", text: ", " },
        { type: "text", text: "nghiêng", marks: [{ type: "italic" }] },
        { type: "text", text: ", " },
        { type: "text", text: "gạch", marks: [{ type: "strike" }] },
        { type: "text", text: ", " },
        { type: "text", text: "nổi bật", marks: [{ type: "highlight" }] },
        { type: "text", text: ", " },
        { type: "text", text: "a`b", marks: [{ type: "code" }] },
        { type: "text", text: " và " },
        {
          type: "text",
          text: "QuietDesk",
          marks: [
            {
              type: "link",
              attrs: { href: "https://quietdesk.app", title: "Trang chủ" },
            },
          ],
        },
      ],
    },
    {
      type: "taskList",
      content: [
        {
          type: "taskItem",
          attrs: { checked: true },
          content: [{ type: "paragraph", content: [{ type: "text", text: "Xong CRDT" }] }],
        },
        {
          type: "taskItem",
          attrs: { checked: false },
          content: [{ type: "paragraph", content: [{ type: "text", text: "Viết test" }] }],
        },
      ],
    },
    {
      type: "bulletList",
      content: [
        {
          type: "listItem",
          content: [
            { type: "paragraph", content: [{ type: "text", text: "Mục 1" }] },
            {
              type: "orderedList",
              attrs: { start: 2 },
              content: [
                {
                  type: "listItem",
                  content: [{ type: "paragraph", content: [{ type: "text", text: "Con 2" }] }],
                },
              ],
            },
          ],
        },
      ],
    },
    {
      type: "blockquote",
      content: [
        {
          type: "paragraph",
          content: [{ type: "text", text: "Lưu ý quan trọng khi thi cuối kỳ." }],
        },
      ],
    },
    {
      type: "codeBlock",
      attrs: { language: "ts" },
      content: [
        {
          type: "text",
          text: "const x = `<script>alert(1)</script>`;\nconst fence = '```';",
        },
      ],
    },
    {
      type: "table",
      content: [
        {
          type: "tableRow",
          content: [
            {
              type: "tableHeader",
              content: [{ type: "paragraph", content: [{ type: "text", text: "Cột A" }] }],
            },
            {
              type: "tableHeader",
              content: [{ type: "paragraph", content: [{ type: "text", text: "Cột B" }] }],
            },
          ],
        },
        {
          type: "tableRow",
          content: [
            {
              type: "tableCell",
              content: [{ type: "paragraph", content: [{ type: "text", text: "a | b" }] }],
            },
            {
              type: "tableCell",
              content: [{ type: "paragraph", content: [{ type: "text", text: "100%" }] }],
            },
          ],
        },
      ],
    },
    {
      type: "horizontalRule",
    },
    {
      type: "image",
      attrs: {
        src: "https://cdn.example.com/diagram.png",
        alt: "Sơ đồ [v2]",
        title: "Kiến trúc",
      },
    },
  ],
};

describe("Gói 4 — Export Markdown (toMarkdown.ts)", () => {
  it("xuất Markdown kèm YAML frontmatter và các khối GFM đầy đủ", () => {
    const md = prosemirrorToMarkdown(SAMPLE_DOC, {
      title: 'Ghi chú: "Kế hoạch"',
      tags: ["Kỹ thuật", "Web"],
      updatedAt: "2026-12-01T10:00:00.000Z",
    });

    expect(md).toContain("---\ntitle: \"Ghi chú: \\\"Kế hoạch\\\"\"");
    expect(md).toContain('tags:\n  - "Kỹ thuật"\n  - "Web"');
    expect(md).toContain('updated_at: "2026-12-01T10:00:00.000Z"');
    expect(md).toContain("# Tài liệu Kiến trúc Hệ thống");
    expect(md).toContain(
      'Chữ **đậm**, *nghiêng*, ~~gạch~~, ==nổi bật==, ``a`b`` và [QuietDesk](https://quietdesk.app "Trang chủ")',
    );
    expect(md).toContain("- [x] Xong CRDT\n- [ ] Viết test");
    expect(md).toContain("- Mục 1\n\n  2. Con 2");
    expect(md).toContain("> Lưu ý quan trọng khi thi cuối kỳ.");
    // Tự động dùng 4 backticks khi nội dung codeBlock có 3 backticks
    expect(md).toContain("````ts\nconst x = `<script>alert(1)</script>`;\nconst fence = '```';\n````");
    // Bảng GFM escape ký tự |
    expect(md).toContain("| Cột A | Cột B |\n| --- | --- |\n| a \\| b | 100% |");
    expect(md).toContain("\n---\n");
    expect(md).toContain('![Sơ đồ \\[v2\\]](https://cdn.example.com/diagram.png "Kiến trúc")');
  });

  it("hỗ trợ tắt YAML frontmatter và trích xuất văn bản thuần", () => {
    const md = prosemirrorToMarkdown(SAMPLE_DOC, {
      title: "Ẩn frontmatter",
      includeFrontmatter: false,
    });
    expect(md.startsWith("# Tài liệu Kiến trúc Hệ thống")).toBe(true);

    const plain = extractPlainTextFromJson(SAMPLE_DOC);
    expect(plain).toContain("Tài liệu Kiến trúc Hệ thống");
    expect(plain).toContain("Xong CRDT");
  });
});

describe("Gói 4 — Export HTML & Chống XSS (toHtml.ts)", () => {
  it("escapeHtml và sanitizeUrl chặn triệt để payload XSS", () => {
    expect(escapeHtml(`<script>"alert('x')" &</script>`)).toBe(
      "&lt;script&gt;&quot;alert(&#39;x&#39;)&quot; &amp;&lt;/script&gt;",
    );

    expect(sanitizeUrl("javascript:alert(1)")).toBeNull();
    expect(sanitizeUrl("  JaVaScRiPt:alert(1)")).toBeNull();
    expect(sanitizeUrl("vbscript:msgbox(1)")).toBeNull();
    expect(sanitizeUrl("data:text/html,<script>alert(1)</script>")).toBeNull();
    expect(sanitizeUrl("data:image/svg+xml;base64,PHN2Zz4=", true)).toBeNull();
    expect(sanitizeUrl("data:image/png;base64,iVBORw0KGgo=", true)).toBe(
      "data:image/png;base64,iVBORw0KGgo=",
    );
    expect(sanitizeUrl("https://quietdesk.app/notes")).toBe(
      "https://quietdesk.app/notes",
    );
  });

  it("vô hiệu hóa <script>, <img onerror> và link javascript: trong ProseMirror JSON", () => {
    const xssDoc: Json = {
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [
            { type: "text", text: "<script>alert('xss')</script>" },
            {
              type: "text",
              text: "Click độc hại",
              marks: [{ type: "link", attrs: { href: "javascript:alert(1)" } }],
            },
          ],
        },
        {
          type: "image",
          attrs: {
            src: "javascript:alert(document.cookie)",
            alt: '" onerror="alert(1)',
          },
        },
        {
          type: "image",
          attrs: {
            src: "https://example.com/safe.png",
            alt: 'ảnh "an toàn"',
          },
        },
      ],
    };

    const fragment = prosemirrorToHtmlFragment(xssDoc);
    expect(fragment).not.toContain("<script>");
    expect(fragment).toContain("&lt;script&gt;alert(&#39;xss&#39;)&lt;/script&gt;");
    expect(fragment).not.toContain("javascript:");
    expect(fragment).toContain("Click độc hại");
    expect(fragment).toContain('alt="ảnh &quot;an toàn&quot;"');
  });

  it("xuất tài liệu HTML5 hoàn chỉnh kèm CSS in ấn @media print", () => {
    const html = prosemirrorToHtmlDocument(SAMPLE_DOC, {
      title: 'Ghi chú <script>alert(1)</script>',
      tags: ["<b>Tag</b>"],
      updatedAt: "2026-12-01",
      readingFont: "serif",
    });

    expect(html).toContain("<!DOCTYPE html>");
    expect(html).toContain("<title>Ghi chú &lt;script&gt;alert(1)&lt;/script&gt; — QuietDesk</title>");
    expect(html).toContain('<span class="tag">&lt;b&gt;Tag&lt;/b&gt;</span>');
    expect(html).toContain('"Literata", Georgia, serif');
    expect(html).toContain('<ul class="task-list">');
    expect(html).toContain('<input type="checkbox" disabled="disabled" checked="checked" />');
    expect(html).toContain("<table><tbody>");
    expect(html).toContain('<pre><code class="language-ts">');
    expect(html).toContain("@media print");
  });
});
