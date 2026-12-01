import { describe, expect, it } from "vitest";
import * as Y from "yjs";
import {
  getServerEnv,
  isResendConfigured,
  isSupabaseConfigured,
} from "@/lib/env";
import { decodeBytea, encodeByteaHex } from "@/lib/supabase/bytea";
import {
  encodeYjsFromProseMirrorJson,
  extractPlainTextFromJson,
  htmlToProseMirrorJson,
} from "../../scripts/lib/prosemirror-yjs";
import { buildSampleNotes } from "../../scripts/lib/sample-notes";

describe("Gói 1 — Nền tảng, Env tùy chọn Resend & Dữ liệu mẫu", () => {
  it("vẫn hoạt động mượt mà khi không có RESEND_API_KEY", () => {
    const fakeEnv = {
      NEXT_PUBLIC_APP_URL: "https://quietdesk.vercel.app",
      NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon-key-sample",
      RESEND_API_KEY: "",
    };

    expect(isSupabaseConfigured(fakeEnv)).toBe(true);
    expect(isResendConfigured(fakeEnv)).toBe(false);

    const serverEnv = getServerEnv(fakeEnv);
    expect(serverEnv.RESEND_API_KEY).toBeUndefined();
    expect(serverEnv.NEXT_PUBLIC_SUPABASE_URL).toBe(
      "https://example.supabase.co",
    );
  });

  it("chuyển đổi bytea hex chính xác cho Yjs state", () => {
    const bytes = new Uint8Array([1, 2, 15, 255]);
    const encoded = encodeByteaHex(bytes);
    expect(encoded).toBe("\\x01020fff");

    const decoded = decodeBytea(encoded);
    expect(decoded).toEqual(bytes);
  });

  it("loại bỏ XSS khi chuyển đổi HTML cũ từ Summernote sang ProseMirror JSON", () => {
    const dirtyHtml = `
      <h1>Tiêu đề cũ</h1>
      <p onclick="alert(1)">Nội dung <b>an toàn</b></p>
      <script>fetch("https://evil.test")</script>
      <ul><li>Việc 1</li><li>Việc 2</li></ul>
    `;

    const doc = htmlToProseMirrorJson(dirtyHtml);
    const plain = extractPlainTextFromJson(doc);

    expect(plain).toContain("Tiêu đề cũ");
    expect(plain).toContain("Nội dung an toàn");
    expect(plain).toContain("Việc 1");
    expect(plain).not.toContain("alert(1)");
    expect(plain).not.toContain("evil.test");

    const binary = encodeYjsFromProseMirrorJson(doc);
    expect(binary.byteLength).toBeGreaterThan(0);

    const ydoc = new Y.Doc();
    Y.applyUpdate(ydoc, binary);
    const serialized = ydoc.getXmlFragment("default").toJSON();
    expect(serialized).toContain("Tiêu đề cũ");
    expect(serialized).toContain("Việc 1");
  });

  it("tạo đủ 3 ghi chú mẫu tiếng Việt chứa bảng, checklist và code block", () => {
    const samples = buildSampleNotes();
    expect(samples).toHaveLength(3);

    const firstDocTypes = samples[0]!.doc.content.map((node) => node.type);
    expect(firstDocTypes).toContain("taskList");
    expect(firstDocTypes).toContain("table");
    expect(firstDocTypes).toContain("codeBlock");

    const decodedFirst = new Y.Doc();
    Y.applyUpdate(decodedFirst, samples[0]!.ydocState);
    expect(decodedFirst.getXmlFragment("default").toJSON()).toContain(
      "Chào mừng đến với QuietDesk — Hướng dẫn sử dụng & Định dạng nâng cao",
    );

    for (const sample of samples) {
      expect(sample.title.length).toBeGreaterThan(5);
      expect(sample.contentText.length).toBeGreaterThan(20);
      expect(sample.ydocState.byteLength).toBeGreaterThan(10);
    }
  });
});
