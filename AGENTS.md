# AGENTS.md — Quy Chuẩn Phát Triển QuietDesk

Tài liệu này là bộ quy tắc bắt buộc cho mọi Agent (và lập trình viên) tham gia xây dựng **QuietDesk**.

---

## 1. Quy tắc Git & Giao tiếp Bắt Buộc

- **Ngôn ngữ giao tiếp:** Luôn giải thích, báo cáo tiến độ, ghi chú PR và viết nội dung hướng tới người dùng bằng **tiếng Việt** rõ ràng, ngắn gọn.
- **Bảo vệ bản lưu trữ `v1-legacy`:** Nhánh `v1-legacy` (commit `e44bd49`) là bản sao lưu nguyên trạng của phiên bản Laravel v1. Không bao giờ `git push --force`, `rebase` hay sửa đổi `v1-legacy`; phát triển mới thực hiện trên nhánh tính năng rồi gộp vào `main`.
- **Cập nhật tiến độ:** Sau khi hoàn thành và kiểm chứng một gói/đầu việc, cập nhật trạng thái `[x]` tương ứng trong [`PROGRESS.md`](./PROGRESS.md).
- **Không bịa đặt kết quả:** Chỉ báo cáo test/build đạt khi đã chạy lệnh kiểm chứng trực tiếp sau lần sửa cuối cùng và quan sát exit code `0`.

---

## 2. Tech Stack Chính Thức (V2)

- **Framework:** Next.js (App Router, React 19, TypeScript `strict: true`)
- **Styling & Design System:** Tailwind CSS v4 + CSS Tokens chuẩn theo [`DESIGN.md`](./DESIGN.md) (*"The Quiet Study Desk"*), icon vector **Lucide React** (`1.5px` stroke). Tuyệt đối không dùng Bootstrap, jQuery hay emoji làm icon giao diện.
- **Trình soạn thảo:** **Tiptap v2 (ProseMirror)** — không lưu/render HTML thô từ chuỗi không kiểm soát.
- **Đồng bộ Real-Time & Offline-First:** **Yjs CRDT** + **`y-indexeddb`** + **Supabase Realtime Private Broadcast & Presence**.
- **Backend / Database / Auth / Storage:** **Supabase** (PostgreSQL + RLS + Supabase Auth + Storage region Singapore `ap-southeast-1`).
- **Email (Tùy chọn):** **Resend** — bắt buộc thiết kế theo cơ chế graceful fallback: nếu thiếu `RESEND_API_KEY`, ứng dụng vẫn đăng ký/đăng nhập/chia sẻ bình thường qua Supabase, tuyệt đối không throw error hay crash.
- **Kiểm thử & Chất lượng:** **Vitest** (unit/integration), **Playwright** (E2E), **ESLint**, **TypeScript (`tsc --noEmit`)**.
- **Deploy:** Vercel (Frontend/API) + Supabase + GitHub Actions CI/CD.

---

## 3. Cấu Trúc Thư Mục & Phân Quyền File Song Song

Để chạy nhiều Agent song song mà không xảy ra xung đột (merge conflict), mỗi Gói công việc chỉ được chỉnh sửa các file thuộc phạm vi sở hữu dưới đây:

```text
├── AGENTS.md                         # Quy chuẩn dự án (file này)
├── DESIGN.md                         # Design system & tokens ("The Quiet Study Desk")
├── MASTER_UPGRADE_PLAN.md            # Kiến trúc tổng thể & lộ trình 5 gói
├── PROGRESS.md                       # Checklist theo dõi tiến độ
├── .env.example                      # Biến môi trường mẫu (có hướng dẫn tiếng Việt)
├── package.json / tsconfig.json      # [Gói 1] Cấu hình Next.js & TypeScript
├── supabase/migrations/              # [Gói 1] SQL schema, RLS, Storage & Realtime policies
├── scripts/                          # [Gói 1] Script migrate dữ liệu cũ & seed 3 ghi chú mẫu
├── legacy/                           # [Gói 1] Tài nguyên v1 lưu tham khảo cho script migrate
├── src/
│   ├── types/                        # [Gói 1] Kiểu dữ liệu dùng chung (Database, Note, Sync...)
│   ├── lib/
│   │   ├── env.ts                    # [Gói 1] Kiểm tra biến môi trường an toàn
│   │   ├── supabase/                 # [Gói 1] Browser, Server, Admin & Middleware clients
│   │   ├── collab/                   # [Gói 3] Yjs provider, y-indexeddb, Awareness
│   │   ├── sync/                     # [Gói 3] Debounced snapshot & offline queue
│   │   ├── export/                   # [Gói 4] Xuất Markdown, HTML, Print PDF
│   │   ├── security/                 # [Gói 5] Khóa mật khẩu ghi chú, signed cookie, sanitize
│   │   └── email/                    # [Gói 5] Tích hợp Resend tùy chọn (optional)
│   ├── hooks/                        # [Gói 3] useNoteSync, usePresence
│   ├── styles/                       # [Gói 2] tokens.css theo DESIGN.md
│   ├── components/
│   │   ├── ui/                       # [Gói 2] Button, Input, Dialog, Drawer, Badge, Skeleton...
│   │   ├── layout/                   # [Gói 2] AppShell, SidebarRail, MobileDrawer, ThemeProvider
│   │   ├── command-palette/          # [Gói 2] Bảng lệnh nhanh Ctrl+K
│   │   ├── dashboard/                # [Gói 2] NoteCard, Grid/List, Folders, Tags, Trash
│   │   ├── editor/                   # [Gói 4] NoteEditor, SlashMenu, BubbleToolbar, History...
│   │   ├── share/                    # [Gói 5] ShareDialog & quản lý quyền
│   │   └── lock/                     # [Gói 5] NoteLockGate & form đặt/mở mật khẩu
│   └── app/
│       ├── (auth)/                   # [Gói 1] Login, Register, Forgot Password, Auth Callback
│       ├── (app)/
│       │   ├── layout.tsx            # [Gói 2] Layout vùng Workspace
│       │   ├── notes/page.tsx        # [Gói 2] Trang danh sách ghi chú / Dashboard
│       │   ├── settings/page.tsx     # [Gói 2] Trang cài đặt hồ sơ & giao diện
│       │   └── notes/[id]/page.tsx   # [Gói 4] Trang soạn thảo ghi chú chi tiết
│       ├── share/[token]/page.tsx    # [Gói 5] Trang xem/cộng tác qua Public Share Link
│       └── api/
│           ├── notes/                # [Gói 3] Snapshot, Versions API
│           │   └── [id]/lock/        # [Gói 5] API đặt/mở/gỡ khóa mật khẩu
│           ├── search/               # [Gói 3] Full-text search tiếng Việt
│           └── share/                # [Gói 5] API chia sẻ email & public link
├── public/                           # [Gói 5] sw.js & manifest.webmanifest (PWA)
├── .github/workflows/                # [Gói 5] CI/CD GitHub Actions
└── tests/                            # Unit test theo gói + E2E Playwright [Gói 5]
```

> **Quy tắc sửa file dùng chung:** Nếu Gói 2–5 cần thêm trường vào `src/types/*` hoặc thay đổi DB schema, chỉ bổ sung tối thiểu hoặc thống nhất trước khi merge, tránh sửa chéo thư mục của gói khác.

---

## 4. Lệnh Kiểm Tra Chuẩn (Scripts)

Chạy tại thư mục gốc dự án bằng `npm`:

```bash
npm run dev          # Chạy Next.js dev server tại http://localhost:3000
npm run typecheck    # Kiểm tra kiểu TypeScript nghiêm ngặt (tsc --noEmit)
npm run lint         # Kiểm tra ESLint
npm run test         # Chạy toàn bộ unit test (Vitest)
npm run build        # Build production Next.js
npm run migrate:legacy -- --sqlite legacy/database.sqlite   # Import dữ liệu v1 (tùy chọn --sql-dump)
npm run seed:samples -- --user-email <email>                # Chèn 3 ghi chú mẫu tiếng Việt
```

---

## 5. Ràng Buộc Thiết Kế & Chất Lượng (Checklist Trước Khi Hoàn Thành)

- Tuân thủ [`DESIGN.md`](./DESIGN.md): Light `#FAF9F6` / Dark `#16181D`, Cobalt Ink `#2554C7`/`#5B87F7`, font `Be Vietnam Pro` + `Literata` + `JetBrains Mono`, độ rộng vùng viết `max-width: 70ch`, animation `120–200ms`.
- Mọi biến bí mật (`SUPABASE_SERVICE_ROLE_KEY`, `NOTE_LOCK_JWT_SECRET`, `RESEND_API_KEY`) tuyệt đối không gắn tiền tố `NEXT_PUBLIC_`.
- Mọi tính năng mới phải có kiểm thử tự động tương ứng và vượt qua `npm run typecheck`, `npm run lint`, `npm run test`, `npm run build` trước khi đánh dấu `[x]` trong `PROGRESS.md`.
