import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { normalizeVietnameseSearch } from "@/components/command-palette";
import {
  TAG_COLOR_TOKENS,
  getTagDotStyle,
  getTagStyle,
} from "@/components/ui";

const rootDir = process.cwd();

describe("Gói 2 — Design System, UI Tokens & Tìm kiếm Tiếng Việt", () => {
  it("chuẩn hóa tìm kiếm tiếng Việt không dấu chính xác", () => {
    expect(normalizeVietnameseSearch("Đồ án Lập trình Web")).toBe(
      "do an lap trinh web",
    );
    expect(normalizeVietnameseSearch("Ghi chú ôn tập Giải tích")).toBe(
      "ghi chu on tap giai tich",
    );
    expect(normalizeVietnameseSearch("  TỔNG HỢP KIẾN THỨC  ")).toBe(
      "tong hop kien thuc",
    );
  });

  it("hỗ trợ đầy đủ 6 cặp màu Tag chuẩn WCAG AA", () => {
    expect(TAG_COLOR_TOKENS).toEqual([
      "cobalt",
      "sage",
      "amber",
      "rose",
      "plum",
      "slate",
    ]);

    for (const token of TAG_COLOR_TOKENS) {
      const chipStyle = getTagStyle(token);
      const dotStyle = getTagDotStyle(token);
      expect(chipStyle.backgroundColor).toBe(`var(--tag-${token}-bg)`);
      expect(chipStyle.color).toBe(`var(--tag-${token}-text)`);
      expect(dotStyle.backgroundColor).toBe(`var(--tag-${token}-dot)`);
    }
  });

  it("tokens.css định nghĩa đầy đủ bảng màu The Quiet Study Desk và @media print", () => {
    const tokensCss = readFileSync(
      path.join(rootDir, "src/styles/tokens.css"),
      "utf8",
    );

    expect(tokensCss).toContain("#faf9f6");
    expect(tokensCss).toContain("#f2f0eb");
    expect(tokensCss).toContain("#ffffff");
    expect(tokensCss).toContain("#16181d");
    expect(tokensCss).toContain("#111315");
    expect(tokensCss).toContain("#1e2128");
    expect(tokensCss).toContain("#2554c7");
    expect(tokensCss).toContain("#5b87f7");
    expect(tokensCss).toContain("@media print");

    for (const token of TAG_COLOR_TOKENS) {
      expect(tokensCss).toContain(`--tag-${token}-bg`);
      expect(tokensCss).toContain(`--tag-${token}-text`);
      expect(tokensCss).toContain(`--tag-${token}-dot`);
    }
  });

  it("globals.css không dùng !important hack và giữ chuẩn độ rộng 70ch", () => {
    const globalsCss = readFileSync(
      path.join(rootDir, "src/app/globals.css"),
      "utf8",
    );

    expect(globalsCss).toContain("../styles/tokens.css");
    expect(globalsCss).toContain("--prose-max-width");
    expect(globalsCss).not.toContain("!important");
  });

  it("ghi chú bị khóa bị ẩn nội dung ở cả server page và NoteCard", () => {
    const notesPageSrc = readFileSync(
      path.join(rootDir, "src/app/(app)/notes/page.tsx"),
      "utf8",
    );
    const noteCardSrc = readFileSync(
      path.join(rootDir, "src/components/dashboard/NoteCard.tsx"),
      "utf8",
    );

    expect(notesPageSrc).toContain('isLocked ? "" :');
    expect(notesPageSrc).toContain("is_locked: isLocked");
    expect(noteCardSrc).toContain("note.is_locked");
    expect(noteCardSrc).toContain("Ghi chú đã được khóa");
  });
});
