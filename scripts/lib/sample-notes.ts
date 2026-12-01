import type { TagColorToken } from "@/types/database";
import {
  encodeYjsFromProseMirrorJson,
  extractPlainTextFromJson,
  type ProseMirrorDoc,
} from "./prosemirror-yjs";

export interface SampleNoteBlueprint {
  title: string;
  pinned: boolean;
  tags: Array<{ name: string; color: TagColorToken }>;
  doc: ProseMirrorDoc;
  ydocState: Uint8Array;
  contentText: string;
}

function buildBlueprint(
  title: string,
  pinned: boolean,
  tags: Array<{ name: string; color: TagColorToken }>,
  doc: ProseMirrorDoc,
): SampleNoteBlueprint {
  return {
    title,
    pinned,
    tags,
    doc,
    ydocState: encodeYjsFromProseMirrorJson(doc),
    contentText: extractPlainTextFromJson(doc),
  };
}

export function buildSampleNotes(): SampleNoteBlueprint[] {
  const formattingGuide: ProseMirrorDoc = {
    type: "doc",
    content: [
      {
        type: "heading",
        attrs: { level: 1 },
        content: [
          {
            type: "text",
            text: "Chào mừng đến với QuietDesk — Hướng dẫn sử dụng & Định dạng nâng cao",
          },
        ],
      },
      {
        type: "paragraph",
        content: [
          {
            type: "text",
            text: "QuietDesk là không gian ghi chú cá nhân và cộng tác thời gian thực chuẩn CRDT. Hãy gõ ",
          },
          { type: "text", text: "/", marks: [{ type: "code" }] },
          {
            type: "text",
            text: " ở đầu dòng để chèn nhanh khối nội dung hoặc nhấn ",
          },
          { type: "text", text: "Ctrl+K", marks: [{ type: "code" }] },
          {
            type: "text",
            text: " để tìm kiếm toàn văn tiếng Việt không dấu và điều hướng tức thì.",
          },
        ],
      },
      {
        type: "heading",
        attrs: { level: 2 },
        content: [{ type: "text", text: "1. Danh sách tác vụ tương tác (Checklist)" }],
      },
      {
        type: "taskList",
        content: [
          {
            type: "taskItem",
            attrs: { checked: true },
            content: [
              {
                type: "paragraph",
                content: [
                  {
                    type: "text",
                    text: "Đồng bộ đa tab & đa thiết bị từng ký tự qua Yjs CRDT",
                  },
                ],
              },
            ],
          },
          {
            type: "taskItem",
            attrs: { checked: true },
            content: [
              {
                type: "paragraph",
                content: [
                  {
                    type: "text",
                    text: "Lưu ngoại tuyến tự động bằng IndexedDB và tự hợp nhất khi có mạng",
                  },
                ],
              },
            ],
          },
          {
            type: "taskItem",
            attrs: { checked: false },
            content: [
              {
                type: "paragraph",
                content: [
                  {
                    type: "text",
                    text: "Thử kéo-thả hoặc dán ảnh (Ctrl+V) trực tiếp vào trình soạn thảo",
                  },
                ],
              },
            ],
          },
        ],
      },
      {
        type: "heading",
        attrs: { level: 2 },
        content: [{ type: "text", text: "2. Bảng phím tắt & Thao tác hiệu suất cao" }],
      },
      {
        type: "table",
        content: [
          {
            type: "tableRow",
            content: [
              {
                type: "tableHeader",
                content: [{ type: "paragraph", content: [{ type: "text", text: "Phím tắt" }] }],
              },
              {
                type: "tableHeader",
                content: [{ type: "paragraph", content: [{ type: "text", text: "Hành động" }] }],
              },
              {
                type: "tableHeader",
                content: [{ type: "paragraph", content: [{ type: "text", text: "Mô tả" }] }],
              },
            ],
          },
          {
            type: "tableRow",
            content: [
              {
                type: "tableCell",
                content: [{ type: "paragraph", content: [{ type: "text", text: "Ctrl + K" }] }],
              },
              {
                type: "tableCell",
                content: [{ type: "paragraph", content: [{ type: "text", text: "Command Palette" }] }],
              },
              {
                type: "tableCell",
                content: [{ type: "paragraph", content: [{ type: "text", text: "Tìm ghi chú, chuyển thư mục, đổi giao diện" }] }],
              },
            ],
          },
          {
            type: "tableRow",
            content: [
              {
                type: "tableCell",
                content: [{ type: "paragraph", content: [{ type: "text", text: "Gõ /" }] }],
              },
              {
                type: "tableCell",
                content: [{ type: "paragraph", content: [{ type: "text", text: "Slash Command" }] }],
              },
              {
                type: "tableCell",
                content: [{ type: "paragraph", content: [{ type: "text", text: "Chèn bảng, checklist, code block, callout, ảnh" }] }],
              },
            ],
          },
          {
            type: "tableRow",
            content: [
              {
                type: "tableCell",
                content: [{ type: "paragraph", content: [{ type: "text", text: "Ctrl + S" }] }],
              },
              {
                type: "tableCell",
                content: [{ type: "paragraph", content: [{ type: "text", text: "Lưu mốc phiên bản" }] }],
              },
              {
                type: "tableCell",
                content: [{ type: "paragraph", content: [{ type: "text", text: "Chụp snapshot vào lịch sử phiên bản" }] }],
              },
            ],
          },
        ],
      },
      {
        type: "heading",
        attrs: { level: 2 },
        content: [{ type: "text", text: "3. Khối mã nguồn (Code Block)" }],
      },
      {
        type: "codeBlock",
        attrs: { language: "typescript" },
        content: [
          {
            type: "text",
            text: `import * as Y from "yjs";\n\nconst ydoc = new Y.Doc();\n// Mọi chỉnh sửa song song hợp nhất toán học qua CRDT, không bao giờ ghi đè nhau`,
          },
        ],
      },
      {
        type: "blockquote",
        content: [
          {
            type: "paragraph",
            content: [
              {
                type: "text",
                text: "Mẹo đọc viết lâu: Bật phông chữ Serif (Literata) ở thanh công cụ phía trên để tối ưu trải nghiệm đọc tài liệu dài.",
              },
            ],
          },
        ],
      },
    ],
  };

  const weeklyPlan: ProseMirrorDoc = {
    type: "doc",
    content: [
      {
        type: "heading",
        attrs: { level: 1 },
        content: [{ type: "text", text: "Kế hoạch công việc & theo dõi tiến độ tuần" }],
      },
      {
        type: "paragraph",
        content: [
          {
            type: "text",
            text: "Trọng tâm tuần: Hoàn thiện sprint phát hành phiên bản v2, tối ưu hiệu năng truy vấn và kiểm thử luồng cộng tác đa người dùng.",
          },
        ],
      },
      {
        type: "heading",
        attrs: { level: 2 },
        content: [{ type: "text", text: "Mục tiêu ưu tiên cao (P0)" }],
      },
      {
        type: "taskList",
        content: [
          {
            type: "taskItem",
            attrs: { checked: true },
            content: [
              {
                type: "paragraph",
                content: [{ type: "text", text: "Kiểm tra Row Level Security (RLS) và khóa mật khẩu ghi chú end-to-end" }],
              },
            ],
          },
          {
            type: "taskItem",
            attrs: { checked: false },
            content: [
              {
                type: "paragraph",
                content: [{ type: "text", text: "Rà soát Core Web Vitals & đóng gói PWA trên Vercel Production" }],
              },
            ],
          },
          {
            type: "taskItem",
            attrs: { checked: false },
            content: [
              {
                type: "paragraph",
                content: [{ type: "text", text: "Cập nhật changelog phát hành và chia sẻ tài liệu cho đội ngũ" }],
              },
            ],
          },
        ],
      },
      {
        type: "heading",
        attrs: { level: 2 },
        content: [{ type: "text", text: "Lịch trình theo ngày" }],
      },
      {
        type: "table",
        content: [
          {
            type: "tableRow",
            content: [
              {
                type: "tableHeader",
                content: [{ type: "paragraph", content: [{ type: "text", text: "Ngày" }] }],
              },
              {
                type: "tableHeader",
                content: [{ type: "paragraph", content: [{ type: "text", text: "Hạng mục chính" }] }],
              },
              {
                type: "tableHeader",
                content: [{ type: "paragraph", content: [{ type: "text", text: "Tiến độ" }] }],
              },
            ],
          },
          {
            type: "tableRow",
            content: [
              {
                type: "tableCell",
                content: [{ type: "paragraph", content: [{ type: "text", text: "Thứ 2 – Thứ 3" }] }],
              },
              {
                type: "tableCell",
                content: [{ type: "paragraph", content: [{ type: "text", text: "Triển khai API đồng bộ & bộ test CRDT" }] }],
              },
              {
                type: "tableCell",
                content: [{ type: "paragraph", content: [{ type: "text", text: "Hoàn tất" }] }],
              },
            ],
          },
          {
            type: "tableRow",
            content: [
              {
                type: "tableCell",
                content: [{ type: "paragraph", content: [{ type: "text", text: "Thứ 4 – Thứ 5" }] }],
              },
              {
                type: "tableCell",
                content: [{ type: "paragraph", content: [{ type: "text", text: "Kiểm thử E2E & tinh chỉnh UI Light/Dark" }] }],
              },
              {
                type: "tableCell",
                content: [{ type: "paragraph", content: [{ type: "text", text: "Đang thực hiện" }] }],
              },
            ],
          },
          {
            type: "tableRow",
            content: [
              {
                type: "tableCell",
                content: [{ type: "paragraph", content: [{ type: "text", text: "Thứ 6" }] }],
              },
              {
                type: "tableCell",
                content: [{ type: "paragraph", content: [{ type: "text", text: "Deploy Vercel & rà soát hậu kiểm" }] }],
              },
              {
                type: "tableCell",
                content: [{ type: "paragraph", content: [{ type: "text", text: "Chờ triển khai" }] }],
              },
            ],
          },
        ],
      },
    ],
  };

  const technicalMeetingDoc: ProseMirrorDoc = {
    type: "doc",
    content: [
      {
        type: "heading",
        attrs: { level: 1 },
        content: [{ type: "text", text: "Biên bản họp & Tài liệu kỹ thuật cộng tác thời gian thực" }],
      },
      {
        type: "paragraph",
        content: [
          {
            type: "text",
            text: "Tài liệu thống nhất kiến trúc đồng bộ CRDT, phân quyền chia sẻ Viewer/Editor và quy trình kiểm thử song song giữa nhiều thành viên.",
          },
        ],
      },
      {
        type: "heading",
        attrs: { level: 2 },
        content: [{ type: "text", text: "Quyết định kiến trúc đã chốt" }],
      },
      {
        type: "bulletList",
        content: [
          {
            type: "listItem",
            content: [
              {
                type: "paragraph",
                content: [
                  { type: "text", text: "Trạng thái văn bản lưu dạng nhị phân " },
                  { type: "text", text: "Yjs", marks: [{ type: "bold" }] },
                  { type: "text", text: " trong cột bytea và đồng bộ cục bộ qua " },
                  { type: "text", text: "y-indexeddb", marks: [{ type: "code" }] },
                  { type: "text", text: "." },
                ],
              },
            ],
          },
          {
            type: "listItem",
            content: [
              {
                type: "paragraph",
                content: [
                  { type: "text", text: "Kênh Realtime sử dụng topic ký HMAC-SHA256 chỉ cấp trên Server sau khi xác thực quyền truy cập và mở khóa mật khẩu." },
                ],
              },
            ],
          },
          {
            type: "listItem",
            content: [
              {
                type: "paragraph",
                content: [
                  { type: "text", text: "Tìm kiếm toàn văn tiếng Việt sử dụng PostgreSQL " },
                  { type: "text", text: "tsvector + unaccent", marks: [{ type: "code" }] },
                  { type: "text", text: " với chỉ mục GIN." },
                ],
              },
            ],
          },
        ],
      },
      {
        type: "heading",
        attrs: { level: 2 },
        content: [{ type: "text", text: "Phân công & Trách nhiệm (RACI)" }],
      },
      {
        type: "table",
        content: [
          {
            type: "tableRow",
            content: [
              {
                type: "tableHeader",
                content: [{ type: "paragraph", content: [{ type: "text", text: "Vai trò" }] }],
              },
              {
                type: "tableHeader",
                content: [{ type: "paragraph", content: [{ type: "text", text: "Quyền hạn" }] }],
              },
              {
                type: "tableHeader",
                content: [{ type: "paragraph", content: [{ type: "text", text: "Phạm vi thao tác" }] }],
              },
            ],
          },
          {
            type: "tableRow",
            content: [
              {
                type: "tableCell",
                content: [{ type: "paragraph", content: [{ type: "text", text: "Chủ sở hữu (Owner)" }] }],
              },
              {
                type: "tableCell",
                content: [{ type: "paragraph", content: [{ type: "text", text: "Toàn quyền" }] }],
              },
              {
                type: "tableCell",
                content: [{ type: "paragraph", content: [{ type: "text", text: "Chỉnh sửa, chia sẻ email/link, đặt mật khẩu, xóa" }] }],
              },
            ],
          },
          {
            type: "tableRow",
            content: [
              {
                type: "tableCell",
                content: [{ type: "paragraph", content: [{ type: "text", text: "Cộng tác viên (Editor)" }] }],
              },
              {
                type: "tableCell",
                content: [{ type: "paragraph", content: [{ type: "text", text: "Đọc & Sửa" }] }],
              },
              {
                type: "tableCell",
                content: [{ type: "paragraph", content: [{ type: "text", text: "Đồng soạn thảo trực tiếp, đính kèm ảnh, tạo mốc phiên bản" }] }],
              },
            ],
          },
          {
            type: "tableRow",
            content: [
              {
                type: "tableCell",
                content: [{ type: "paragraph", content: [{ type: "text", text: "Người xem (Viewer)" }] }],
              },
              {
                type: "tableCell",
                content: [{ type: "paragraph", content: [{ type: "text", text: "Chỉ đọc" }] }],
              },
              {
                type: "tableCell",
                content: [{ type: "paragraph", content: [{ type: "text", text: "Theo dõi thay đổi real-time, xuất Markdown/HTML/PDF" }] }],
              },
            ],
          },
        ],
      },
      {
        type: "heading",
        attrs: { level: 2 },
        content: [{ type: "text", text: "Bước kiểm thử cộng tác nhanh" }],
      },
      {
        type: "taskList",
        content: [
          {
            type: "taskItem",
            attrs: { checked: false },
            content: [
              {
                type: "paragraph",
                content: [{ type: "text", text: "Mở cùng tài liệu trên 2 tab song song và gõ vào cùng một dòng để kiểm tra CRDT" }],
              },
            ],
          },
          {
            type: "taskItem",
            attrs: { checked: false },
            content: [
              {
                type: "paragraph",
                content: [{ type: "text", text: "Nhấn nút Chia sẻ ở góc trên để mời email thành viên hoặc bật Public Share Link" }],
              },
            ],
          },
        ],
      },
    ],
  };

  return [
    buildBlueprint(
      "Hướng dẫn sử dụng & Định dạng nâng cao",
      true,
      [
        { name: "Hướng dẫn", color: "cobalt" },
        { name: "Tính năng", color: "sage" },
      ],
      formattingGuide,
    ),
    buildBlueprint(
      "Kế hoạch công việc & theo dõi tiến độ tuần",
      true,
      [
        { name: "Công việc", color: "amber" },
        { name: "Kế hoạch", color: "slate" },
      ],
      weeklyPlan,
    ),
    buildBlueprint(
      "Biên bản họp & Tài liệu kỹ thuật cộng tác thời gian thực",
      false,
      [
        { name: "Cộng tác", color: "plum" },
        { name: "Kỹ thuật", color: "cobalt" },
      ],
      technicalMeetingDoc,
    ),
  ];
}
