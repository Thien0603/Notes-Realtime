# PROGRESS.md — Theo Dõi Tiến Độ TDTU Notes v2

> **Nhánh làm việc:** `v2-complete-redesign`  
> **Kế hoạch chi tiết:** [`MASTER_UPGRADE_PLAN.md`](./MASTER_UPGRADE_PLAN.md) | **Hệ thống giao diện:** [`DESIGN.md`](./DESIGN.md)

---

## Gói 1: Nền tảng, Schema Supabase, Auth & Dữ liệu Mẫu
- [x] Tạo `AGENTS.md`, `PROGRESS.md` và `.env.example` (có hướng dẫn tiếng Việt, Resend là tùy chọn)
- [x] Dọn cấu trúc legacy v1 sang `legacy/` (giữ nguyên tài nguyên ảnh/SQLite cũ để migrate) và khởi tạo project Next.js App Router + TypeScript + Tailwind CSS v4
- [x] Viết Supabase SQL migrations (`profiles`, `folders`, `notes`, `tags`, `note_tags`, `note_shares`, `note_versions`, `note_attachments`, RLS policies, Realtime Private Channel & Storage policies, Full-Text Search tiếng Việt với `unaccent`)
- [x] Định nghĩa TypeScript types dùng chung (`src/types/database.ts`, `src/types/notes.ts`) và `src/lib/env.ts` (không lỗi khi thiếu `RESEND_API_KEY`)
- [x] Cài đặt Supabase Auth clients (Browser, Server, Admin, Middleware) và các trang Auth cơ bản (`/login`, `/register`, `/forgot-password`, `/auth/callback`)
- [x] Viết script `scripts/migrate-legacy.ts` (chuyển dữ liệu SQLite / MySQL dump cũ + ảnh sang Supabase) và `scripts/seed-sample-notes.ts` (tạo 3 ghi chú mẫu tiếng Việt: Bảng/Checklist/Code, Kế hoạch ngày, Mẫu cộng tác)
- [x] Chạy `npm run typecheck`, `npm run lint`, `npm run test`, `npm run build` đều đạt 0 lỗi

## Gói 2: Design System ("The Quiet Study Desk"), App Shell & Dashboard
- [x] Cấu hình CSS design tokens (`src/styles/tokens.css`, `src/app/globals.css`) bám sát `DESIGN.md` (Light `#FAF9F6`, Dark `#16181D`, Cobalt Ink `#2554C7`)
- [x] Xây bộ UI primitives chuẩn accessibility (`Button`, `Input`, `Dialog`, `Drawer`, `Badge`, `Skeleton`, `Toast`) dùng icon Lucide 1.5px
- [x] Xây App Shell 3 vùng responsive (`SidebarRail` có thể thu gọn `Ctrl+\`, `MobileDrawer`, `ThemeProvider` Sáng/Tối/Hệ thống)
- [x] Xây trang Dashboard `/notes` (Grid/List, Ghim ghi chú, Lọc theo Thư mục/Tag, Thùng rác khôi phục 30 ngày) và `/settings`
- [x] Xây bảng lệnh nhanh Command Palette (`Ctrl+K` / `Cmd+K`) tìm kiếm & thao tác nhanh bằng bàn phím

## Gói 3: CRDT Yjs Real-Time, Offline-First IndexedDB & Sync/Search API
- [x] Cài đặt `SupabaseYjsProvider` đồng bộ delta nhị phân & Awareness cursors qua Supabase Realtime Private Channel
- [x] Tích hợp `y-indexeddb` lưu tức thì mọi nét gõ offline và tự hợp nhất CRDT khi có mạng lại
- [x] Xây hook `useNoteSync` & `usePresence` + hàng đợi đồng bộ snapshot
- [x] Viết API `/api/notes`, `/api/notes/[id]`, `/api/notes/[id]/versions`, `/api/search` (tìm kiếm tiếng Việt không dấu `unaccent`)
- [x] Viết Vitest unit tests kiểm chứng gộp CRDT đa nhánh không mất dữ liệu

## Gói 4: Block Editor Tiptap, Slash Menu, Media & Export
- [x] Xây `<NoteEditor>` dùng Tiptap v3 + Yjs Collaboration & CollaborationCaret (hỗ trợ Markdown shortcuts, max-width `70ch`)
- [x] Xây Slash Command menu (`/h1`, `/todo`, `/code`, `/callout`, `/table`, `/image`) & Bubble Formatting Toolbar
- [x] Kéo-thả / dán ảnh upload trực tiếp lên Supabase Storage bằng Optimistic UI (không `location.reload()`)
- [x] Xây ngăn kéo Lịch sử phiên bản (`VersionHistoryDrawer`) & bộ xuất file Markdown (`.md`), HTML, Print PDF (`@media print`)
- [x] Hoàn thiện trang `/notes/[id]` với thanh trạng thái kết nối trực tiếp (`Live Sync & Presence Pill`)

## Gói 5: Bảo mật Khóa Ghi Chú, Chia Sẻ, PWA & CI/CD Deploy
- [x] Xây hệ thống khóa mật khẩu ghi chú end-to-end (hashing + signed HTTP-only unlock cookie, chặn từ tầng API & Realtime)
- [x] Xây tính năng chia sẻ theo quyền `viewer` / `editor` qua Email (dùng Resend nếu có cấu hình, fallback an toàn nếu chưa có) & Public Share Link `/share/[token]`
- [x] Cấu hình PWA chuẩn (Service Worker + `manifest.webmanifest`)
- [x] Thiết lập GitHub Actions CI/CD (`.github/workflows/ci.yml`) & Playwright E2E smoke test (`tests/e2e/smoke.spec.ts`)
- [x] Hoàn thiện hướng dẫn deploy Vercel + Supabase Singapore (`DEPLOY_GUIDE.md`) & kiểm tra build/typecheck/lint/unit tests
