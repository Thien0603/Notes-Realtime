# KẾ HOẠCH NÂNG CẤP TOÀN DIỆN — TDTU NOTES V2 (`MASTER_UPGRADE_PLAN.md`)

> **Trạng thái:** Đang chờ duyệt trước khi viết code  
> **Nhánh Git làm việc:** `v2-complete-redesign` (tách từ `main` @ `e44bd49`)  
> **Tài liệu thiết kế đi kèm:** [`DESIGN.md`](./DESIGN.md)  
> **Phương pháp lập kế hoạch:** Tổng hợp đánh giá đa trục (*Code Review & Quality*), thiết kế hệ thống giao diện (*Impeccable*), và chia gói thực thi song song không xung đột (*Superpowers Planning*).

---

## 1. SAO LƯU AN TOÀN (GIT BACKUP & RESTORE POINT)

Đã kiểm tra trạng thái Git của repository trước khi lập kế hoạch:
- Repository đã có sẵn Git với nhánh gốc `main` (commit mới nhất: `e44bd49` — *"Hoàn thiện toàn bộ"*, đồng bộ với `origin/main`).
- **Đã tạo và chuyển sang nhánh mới `v2-complete-redesign`** từ `e44bd49`. Nhánh `main` được giữ nguyên vẹn 100% làm điểm khôi phục (restore point) nếu cần quay lại phiên bản v1 bất kỳ lúc nào (`git checkout main`).
- **Lưu ý dọn dẹp môi trường trước khi code Gói 1:**
  - Trong commit cũ `e44bd49`, thư mục `socket-server/node_modules/` từng bị commit nhầm lên Git (vì `.gitignore` dùng `/node_modules` có dấu `/` ở đầu nên chỉ chặn ở thư mục gốc) và hiện đang hiện trạng thái `deleted` trong working tree.
  - `.agents/` và `skills-lock.json` vừa được thêm để phục vụ bộ Agent Skills; khuyến nghị giữ hoặc đưa vào `.gitignore` nếu không muốn đẩy cấu hình AI cá nhân lên remote.
  - Tuyệt đối không sửa code ứng dụng cho đến khi kế hoạch này được bạn đọc và phê duyệt.

---

## 2. ĐÁNH GIÁ TOÀN DIỆN PHIÊN BẢN HIỆN TẠI (V1 AUDIT)

Qua khảo sát toàn bộ mã nguồn Backend (`app/`, `routes/`, `database/`), Frontend (`resources/`), Real-time (`socket-server/`), PWA (`public/sw.js`) và cấu hình Deploy (`.env`, `public/.htaccess`, `.github/workflows/`), bản v1 tồn tại các vấn đề nghiêm trọng sau:

### 2.1. Bảo mật (Critical & High)
1. **Socket Server mở toang hoàn toàn (`socket-server/server.js`):**
   - Cấu hình `cors: { origin: "*" }` và **không có bất kỳ cơ chế xác thực nào** (JWT, session hay kiểm tra quyền phòng). Bất kỳ ai trên Internet đều có thể kết nối tới `https://socket-server-i95i.onrender.com`, gửi `join-note` với ID số tăng dần (`1, 2, 3...`) để nghe trộm toàn bộ nội dung đang gõ hoặc phát sự kiện `edit-note` ghi đè mã độc vào ghi chú của người khác.
2. **Stored XSS qua trình soạn thảo HTML (`NoteController.php` & `edit.blade.php`):**
   - Summernote gửi HTML thô qua `$request->content`, Backend lưu trực tiếp vào DB mà không qua HTML Sanitizer (`HTMLPurifier` hay AST JSON), rồi render thẳng vào trình soạn thảo. Một tài khoản được chia sẻ quyền `editor` có thể chèn thẻ `<img onerror=...>` hoặc `<script>` để đánh cắp phiên của chủ sở hữu.
3. **Lỗ hổng phân quyền & khóa mật khẩu (`NoteController.php`, `NotePasswordController.php`):**
   - `NoteController::show()` để trống, đồng thời `shared_notes/index.blade.php` trỏ link của cả `viewer` sang `notes.edit`. Khi `viewer` bấm "Xem Nội Dung", `NoteController::edit()` chặn bằng `abort(403)` — tức là **tính năng chia sẻ quyền Chỉ xem (`viewer`) hiện tại không hoạt động**.
   - `NotePasswordController::unlock()` **không kiểm tra** user hiện tại có phải chủ sở hữu hay người được chia sẻ ghi chú hay không trước khi lưu ID vào `session('unlocked_notes')`.
   - `NoteController::update()` **không kiểm tra** `session('unlocked_notes')` khi ghi chú có mật khẩu, cho phép gửi request `PUT /notes/{id}` trực tiếp để ghi đè ghi chú đang khóa nếu có quyền editor.
   - `NoteController::deleteImage($id)` chỉ cho phép `user_id === Auth::id()`, trong khi `update()` lại cho `editor` upload ảnh mới — logic phân quyền thiếu nhất quán.
4. **Lộ thông tin & cấu hình nhạy cảm:**
   - File `.env` trên máy hiện bật `APP_DEBUG=true` chung với `APP_ENV=production` (rủi ro lộ stack trace, biến môi trường và mật khẩu SMTP khi có lỗi 500), kèm lỗi đánh máy `APP_URL=APP_URL=https://ghichucuatoi.gt.tc`.
   - Route `GET /tao-link-anh` trong `routes/web.php` cho phép bất kỳ user nào đã đăng nhập gọi `Artisan::call('storage:link')`.
   - `SharedNoteController::store()` dùng validation `'email' => 'exists:users,email'`, cho phép dò quét email người dùng đã đăng ký trong hệ thống.
   - `README.md` đang công khai tài khoản test thật và mật khẩu mẫu.

### 2.2. Đồng bộ Real-Time & Nguy cơ mất dữ liệu (Data Loss / Race Conditions)
1. **Ghi đè toàn bộ chuỗi HTML (Last-Write-Wins thô sơ):**
   - Mỗi lần `onChange` ở Summernote kích hoạt, client phát nguyên toàn bộ HTML (`socket.emit('edit-note', { noteId, content })`). Nếu 2 tab hoặc 2 người cùng sửa ở 2 đoạn khác nhau, dữ liệu người gửi sau sẽ đè mất phần người kia vừa viết.
2. **"Lá chắn" làm mất đồng bộ (`edit.blade.php` dòng 366):**
   - Đoạn `if (isComposing || isFocused) return;` bỏ qua toàn bộ bản cập nhật từ Socket.IO khi con trỏ đang đặt trong ô soạn thảo. Hệ quả: khi Tab A và Tab B cùng mở và focus, hai bên **không thấy nhau cập nhật**, sau đó `autoSave()` (debounce 1000ms) ở tab nào lưu sau sẽ **âm thầm ghi đè mất toàn bộ nội dung** của tab kia trong Database!
3. **Tiêu đề (`title`) không đồng bộ real-time:**
   - Ô nhập `title` chỉ gọi `autoSave()`, không phát qua Socket.IO nên người xem bên kia không thấy tiêu đề đổi cho đến khi F5.
4. **Upload ảnh gây gián đoạn & đồng bộ kiểu chắp vá:**
   - Khi upload ảnh xong, máy người gửi bị ép **`location.reload()`** (mất vị trí con trỏ, ngắt mạch gõ). Máy người nhận khi nhận `images-updated` phải `fetch(window.location.href)` tải lại nguyên trang HTML rồi cắt `#existing-images` ghép vào DOM.
5. **Xung đột dữ liệu Offline (`localStorage`):**
   - Khi tải trang `edit.blade.php`, nếu `localStorage.getItem('offline_note_' + noteId)` còn tồn tại (do lần trước rớt mạng hoặc tắt tab trước khi `autoSave` hoàn tất), client tự động nạp đè bản cũ từ `localStorage` lên dữ liệu mới nhất từ server mà không kiểm tra timestamp hay version.

### 2.3. Trải nghiệm gõ, Kiến trúc Frontend & Hiệu năng
1. **Stack Frontend chắp vá & nặng nề:**
   - Trộn lẫn **Bootstrap 5.2.3** (`laravel/ui`), **Tailwind CSS v4** (`resources/css/app.css`, gần như không dùng), **Summernote Lite 0.8.18 + jQuery 3.6.0** (tải từ CDN), **Socket.IO 4.7.2** (CDN), **FontAwesome 6.4.2** (CDN) cùng hàng trăm dòng JS/CSS viết inline trong Blade.
   - `package.json` ở thư mục gốc liệt kê nhầm hơn 70 gói transitive dependency (như `ansi-regex`, `yargs`, `rollup`...) trực tiếp vào `"dependencies"` và `"start": "node server.js"` trỏ vào file không tồn tại ở root.
2. **Trải nghiệm soạn thảo lạc hậu:**
   - Summernote dựa trên `execCommand` cũ, sinh ra HTML rác (`<span>`, `<font>`, inline styles phức tạp), không hỗ trợ Markdown shortcuts, không có Slash Command (`/`), không có danh sách việc cần làm tương tác, không có code block tô sáng cú pháp.
   - Dark Mode cho Summernote phải vá bằng ~57 dòng CSS `!important` trong `edit.blade.php`; riêng `labels/edit.blade.php` vẫn cứng `bg-white` làm vỡ giao diện Dark Mode.
3. **Lỗi hiệu năng Backend & Database:**
   - **N+1 Query tại `NoteController::index()`:** Chỉ eager load `Note::with('labels')`, nhưng trong `notes/index.blade.php` lại gọi `$note->images->count()`, `$note->images->first()` và `$note->sharedUsers->count()` trong vòng lặp 12 ghi chú — phát sinh thêm 24 câu query thừa mỗi lần tải trang hoặc gõ Live Search! Tương tự tại `SharedNoteController::index()` thiếu `with('user')`.
   - **Ghi đè DB thừa & gửi mail đồng bộ:** `SharedNoteController::store()` gọi `syncWithoutDetaching` **lặp lại 2 lần giống hệt nhau** (dòng 42 và 47) và gọi `Mail::to()->send()` đồng bộ làm treo request tới khi Gmail SMTP phản hồi.
   - **Thiếu Trash (Soft Delete) & dọn file rác:** `NoteController::destroy()` xóa cứng vĩnh viễn ghi chú ngay lập tức và bỏ lại file ảnh mồ côi trong `public/uploads/`.
   - **Lưu trữ file không nhất quán:** Ảnh ghi chú lưu ở `public/uploads/`, còn avatar lưu ở `storage/app/public/avatars/`.
   - **Service Worker (`public/sw.js`) lỗi thời:** Khai báo cache `bootstrap@5.3.0` và `font-awesome@6.0.0` (sai phiên bản so với layout đang dùng), cache trang HTML động dẫn đến nguy cơ hiển thị dữ liệu cũ hoặc rò rỉ cache giữa các lần đăng nhập.
   - **Chưa có test tự động:** `tests/Feature/ExampleTest.php` chỉ là file mặc định của Laravel.

---

## 3. ĐỀ XUẤT NÂNG CẤP CÔNG NGHỆ & NGÔN NGỮ

### 3.1. So sánh hướng nâng cấp

| Tiêu chí | Phương án A: Giữ Laravel 12 + Thêm Inertia/React + Reverb | Phương án B: Full-Stack TypeScript (**Next.js App Router + Tiptap + Yjs**) |
| :--- | :--- | :--- |
| **An toàn kiểu dữ liệu** | PHP + TypeScript tách rời, dễ lệch schema API/Client | **100% TypeScript end-to-end** (DB types → API → UI dùng chung 1 nguồn kiểu) |
| **Trình soạn thảo** | Vẫn phải tự bọc Tiptap/Yjs bên client + đồng bộ state qua PHP | **Tiptap (ProseMirror) + Yjs** bản địa trong hệ sinh thái JS/TS, cực nhẹ (~60KB gzip core) |
| **Độ phức tạp vận hành** | Phải chạy song song 3 tiến trình: PHP-FPM + Laravel Reverb WS + Queue Worker + MySQL | **1 codebase duy nhất** chạy Serverless/Edge, không cần quản lý server PHP hay daemon riêng |
| **Chi phí & Deploy Free** | Khó chạy free ổn định (cần VPS hoặc container có WebSocket persistent) | Cực tối ưu trên **Vercel + Supabase** (0đ/tháng, không sleep sau 15 phút như Render Free) |

### 3.2. Kiến trúc công nghệ đề xuất cho V2
Chuyển đổi toàn bộ dự án sang **Full-Stack TypeScript hiện đại**:
- **Framework & Runtime:** **Next.js 15/16 (App Router, React 19, TypeScript strict)** — hỗ trợ SSR nhanh cho trang landing/public share, App Shell mượt mà cho Workspace, Server Actions & Route Handlers bảo mật.
- **Styling & UI System:** **Tailwind CSS v4** kết hợp CSS Tokens từ [`DESIGN.md`](./DESIGN.md), **Lucide React** (icon vector 1.5px sắc nét, bỏ toàn bộ emoji trong UI chrome), **cmdk** (Command Palette `Ctrl+K`).
- **Trình soạn thảo thế hệ mới:** **Tiptap v2 (dựa trên ProseMirror)** — kiến trúc schema chặt chẽ (loại bỏ hoàn toàn Stored XSS của Summernote), hỗ trợ sẵn Markdown shortcuts (`#`, `- [ ]`, ```` ``` ````), Slash Commands (`/`), Bubble Menu khi bôi đen, kéo-thả/dán ảnh trực tiếp.
- **Offline-First & PWA:** **Yjs (`y-indexeddb`)** lưu trạng thái ghi chú trực tiếp xuống IndexedDB ngay từng mili-giây gõ + **Serwist (Workbox)** cho Service Worker chuẩn App Shell.
- **Kiểm thử & Chất lượng code:** **Vitest** (unit test CRDT/logic), **Playwright** (E2E test đồng bộ 2 tab, khóa mật khẩu, offline), **ESLint + TypeScript `tsc --noEmit`**.

---

## 4. ĐỀ XUẤT CƠ SỞ DỮ LIỆU & ĐỒNG BỘ REAL-TIME TỐI ƯU

### 4.1. So sánh các giải pháp DB & Real-time

| Giải pháp | Cơ chế đồng bộ văn bản | Hỗ trợ nhiều tab/người cùng gõ | Offline-First & tự hợp nhất | Bảo mật & Phân quyền | Chi phí (Gói Free cá nhân) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Cũ (MySQL + Node Socket.IO)** | Gửi nguyên chuỗi HTML (Last-Write-Wins) | Kém (drop packet khi focus, dễ ghi đè mất chữ) | Thủ công bằng `localStorage` (dễ đè bản mới) | Không Auth trên WS, `origin: "*"` | Render Free bị sleep 30–60s cold start |
| **Firebase (Firestore)** | Lắng nghe thay đổi JSON document | Xung đột cấp field; muốn gõ chung phải tự viết OT/CRDT | Tốt (IndexedDB có sẵn) | Firestore Rules | Hào phóng nhưng NoSQL khó làm Search tiếng Việt, Version History & quan hệ |
| **Convex** | Reactive queries + ProseMirror sync plugin | Tốt (`@convex-dev/prosemirror-sync`) | Đang hoàn thiện, phụ thuộc hoàn toàn đám mây Convex | Type-safe Auth tốt | Free mạnh, nhưng khóa chặt vào hệ sinh thái Convex (khó export SQL/FTS tùy biến) |
| **Supabase (PostgreSQL + Realtime + Storage) + Yjs CRDT** *(Đề xuất)* | **CRDT toán học (Yjs)** phát delta nhị phân qua Supabase Broadcast + lưu snapshot Postgres | **Hoàn hảo**: 10+ tab/người gõ cùng một dòng không bao giờ mất chữ, hiện con trỏ từng người | **Tuyệt đối**: `y-indexeddb` lưu mọi nét gõ offline, có mạng tự hợp nhất (`Y.mergeUpdates`) không bao giờ ghi đè | **Row Level Security (RLS)** bảo vệ cả SQL, Storage và Private Realtime Channel bằng JWT | **Free mãi mãi mạnh nhất:** 500MB Postgres, 50k MAU Auth, 1GB Storage, 200 kết nối WS đồng thời, region **Singapore** (~35ms từ VN) |

### 4.2. Kiến trúc đồng bộ đề xuất: **Yjs CRDT + `y-indexeddb` + Supabase Realtime & PostgreSQL**

```mermaid
flowchart LR
    TabA["Tab A / User A (Tiptap + Y.Doc)"] <-->|"1. Lưu tức thì (<1ms)"| IDBA["IndexedDB (y-indexeddb)"]
    TabB["Tab B / User B (Tiptap + Y.Doc)"] <-->|"1. Lưu tức thì (<1ms)"| IDBB["IndexedDB (y-indexeddb)"]
    TabA <-->|"2. Delta nhị phân + Con trỏ (Awareness)"| SupaRT["Supabase Realtime Private Channel (JWT + RLS)"]
    TabB <-->|"2. Delta nhị phân + Con trỏ (Awareness)"| SupaRT
    TabA -->|"3. Debounce 1.5s lưu snapshot"| API["Next.js API / Supabase RPC"]
    API --> PG[("PostgreSQL (ydoc_state BYTEA + tsvector FTS + note_versions)")]
```

**Vì sao giải pháp này giải quyết triệt để mọi lỗi của v1:**
1. **Không bao giờ mất dữ liệu khi nhiều tab/người cùng sửa:** Yjs sử dụng cấu trúc **CRDT (Conflict-free Replicated Data Type)**. Hai máy sửa cùng một lúc (kể cả khi một máy mất mạng 2 tiếng rồi kết nối lại) đều hợp nhất toán học chính xác từng ký tự, giữ nguyên vị trí con trỏ của mỗi người.
2. **Bảo mật kênh Real-time chuẩn mực:** Bỏ hoàn toàn `socket-server` riêng. Kênh Realtime dùng **Supabase Private Broadcast + Presence** kiểm tra quyền trực tiếp qua PostgreSQL RLS (`is_owner` hoặc `shared_notes.role IN ('viewer', 'editor')`). Người ngoài hoặc ghi chú đang khóa mật khẩu sẽ bị từ chối kết nối ngay từ tầng handshake.
3. **Tìm kiếm tiếng Việt cực nhanh:** Khi lưu snapshot lên PostgreSQL, tách văn bản thuần (`content_text`) để đánh chỉ mục GIN `tsvector` + extension `unaccent` (gõ *"hoc tap"* vẫn tìm ra *"Học tập"* trong vài mili-giây).
4. **File ảnh an toàn & không F5:** Ảnh được upload thẳng lên **Supabase Storage** (bucket riêng tư có Signed URL / Policy theo ghi chú), chèn thẳng vào editor bằng Optimistic UI không cần `location.reload()`.

### 4.3. Thiết kế Schema PostgreSQL mới (Tóm tắt)
- `profiles`: `id (uuid, FK auth.users)`, `display_name`, `avatar_url`, `theme ('light'|'dark'|'system')`, `font_size ('small'|'normal'|'large')`, `reading_font ('sans'|'serif')`.
- `folders`: `id (uuid)`, `user_id`, `name`, `parent_id (nullable)`, `position`.
- `notes`: `id (uuid)`, `user_id`, `folder_id (nullable)`, `title`, `ydoc_state (bytea)`, `content_json (jsonb)`, `content_text (text)`, `search_vector (tsvector generated)`, `pinned_at (timestamptz)`, `deleted_at (timestamptz)` *(Thùng rác)*, `password_hash (text nullable)`, `public_share_token (text unique nullable)`, `public_share_role ('viewer'|'editor'|null)`, `updated_by`, `updated_at`.
- `tags` & `note_tags`: `id (uuid)`, `user_id`, `name`, `color_token`.
- `note_shares`: `note_id`, `user_id`, `role ('viewer'|'editor')`, `created_at`.
- `note_versions`: `id (uuid)`, `note_id`, `snapshot_ydoc (bytea)`, `title`, `summary`, `created_by`, `created_at`.
- `note_attachments`: `id (uuid)`, `note_id`, `storage_path`, `mime_type`, `size_bytes`, `created_at`.

---

## 5. TỰ THIẾT KẾ TOÀN BỘ UI/UX & TÍNH NĂNG ĐỘT PHÁ

> Toàn bộ hệ thống màu sắc, typography, spacing, shadow, hình khối và quy chuẩn component đã được chuẩn hóa chi tiết trong file **[`DESIGN.md`](./DESIGN.md)** theo tiêu chuẩn *Impeccable*.

### 5.1. Định hướng thẩm mỹ ("The Quiet Study Desk")
- **Tạm biệt giao diện Bootstrap mặc định & emoji trang trí:** Thay hoàn toàn các icon emoji (`📝`, `🤝`, `🏷️`, `🔒`) trên thanh điều hướng và nút bấm bằng bộ vector icon **Lucide** nét mảnh (`1.5px`), khung soạn thảo mở rộng toàn vùng viết với độ rộng chữ tối ưu `max-width: 70ch` giúp đọc và viết nhiều giờ không mỏi mắt.
- **Bảng màu tinh tế Light / Dark Mode:**
  - *Light Mode:* Nền giấy khoáng ấm `#FAF9F6`, thanh điều hướng `#F2F0EB`, thẻ trắng tinh `#FFFFFF`, chữ than chì `#18181B`.
  - *Dark Mode:* Nền than graphite `#16181D`, thanh điều hướng `#111315`, lớp nổi `#1E2128`, chữ phấn dịu `#ECEEF2` (tránh tuyệt đối `#000000` gây chói viền).
  - *Điểm nhấn duy nhất:* Xanh Cobalt Ink (`#2554C7` sáng / `#5B87F7` tối) chỉ chiếm ≤8% màn hình.
- **Typography tối ưu cho tiếng Việt:** Dùng **`Be Vietnam Pro`** làm font chủ đạo (dấu thanh tiếng Việt cân đối, không dính chữ ở kích thước nhỏ), **`Literata`** cho chế độ đọc tập trung (*Focus Reading Serif*), và **`JetBrains Mono`** cho khối code, phím tắt `Ctrl+K` và thông số đồng bộ.
- **Responsive Desktop & Mobile:**
  - *Desktop (`>= 1024px`):* Bố cục 3 vùng (Thanh điều hướng trái `248px` có thể thu gọn bằng `Ctrl+\` + Vùng viết/Lưới ghi chú + Ngăn kéo phụ bên phải cho Lịch sử phiên bản / Chia sẻ / Tệp đính kèm).
  - *Mobile (`< 768px`):* Thanh điều hướng trượt off-canvas, nút thao tác nhanh gom về thanh đáy vừa tầm ngón cái (`>= 44px`), hỗ trợ cài làm PWA trên điện thoại.

### 5.2. Danh sách tính năng đột phá của V2
1. **Bảng lệnh nhanh Command Palette (`Ctrl+K` / `Cmd+K`):** Tìm kiếm tức thì theo tiêu đề/nội dung, nhảy nhanh sang ghi chú khác, tạo ghi chú mới, chuyển thư mục, bật/tắt Dark Mode, xuất file hoặc mở Thùng rác mà không cần rời tay khỏi bàn phím.
2. **Trình soạn thảo Block & Markdown hiện đại (Slash Command `/` + Bubble Bar):**
   - Gõ `/` để chèn nhanh: Tiêu đề `H1–H3`, Checklist tương tác (`[ ]`), Khối code có tô màu cú pháp, Callout ghi chú nổi bật, Bảng biểu, Đường kẻ phân cách, hoặc Ảnh.
   - Bôi đen văn bản hiện thanh nổi tinh gọn (Đậm, Nghiêng, Gạch ngang, Highlight, Link, Inline Code); lúc bình thường thanh công cụ ẩn đi để trang viết sạch tuyệt đối.
3. **Thanh trạng thái Kết nối & Đồng bộ trực tiếp (Live Telemetry Pill):**
   - Hiển thị rõ ràng: `Đã đồng bộ` (chấm xanh lá), `Đang lưu...`, hoặc `Ngoại tuyến — đã lưu cục bộ vào máy` (chấm hổ phách).
   - Hiện avatar + con trỏ màu của từng cộng tác viên đang mở chung ghi chú theo thời gian thực.
4. **Tổ chức khoa học (Thư mục, Tag màu, Ghim & Thùng rác 30 ngày):**
   - Phân loại theo **Thư mục (Folders)** kết hợp **Tag đa sắc** (6 cặp màu chuẩn WCAG AA).
   - **Thùng rác (Soft Delete):** Xóa ghi chú đưa vào Thùng rác để có thể **Khôi phục** trong 30 ngày trước khi xóa vĩnh viễn (kèm tự động dọn ảnh đính kèm trên Storage).
5. **Lịch sử phiên bản (Version History):**
   - Tự động chụp snapshot mỗi khi có đợt chỉnh sửa lớn hoặc khi nhấn `Ctrl+S`. Cho phép xem trước nội dung các mốc thời gian cũ và khôi phục bằng 1 cú nhấp.
6. **Chia sẻ linh hoạt & Khóa mật khẩu chuẩn bảo mật:**
   - **Chia sẻ qua Email (`viewer` / `editor`):** Gửi email bất đồng bộ qua Resend, phân biệt rõ giao diện chỉ đọc (`viewer` không bị lỗi 403 như v1!) và chỉnh sửa (`editor`).
   - **Public Share Link:** Tạo link chia sẻ công khai (tùy chọn chỉ xem hoặc cho phép cộng tác, có thể tắt link bất cứ lúc nào).
   - **Khóa mật khẩu End-to-End:** Ghi chú có mật khẩu sẽ được mã hóa/bảo vệ ở tầng API & Realtime; bắt buộc xác thực qua signed HTTP-only cookie mới được giải mã tải `ydoc_state` hoặc tham gia kênh Realtime.
7. **Xuất file & In ấn (Export Markdown / HTML / PDF):**
   - Xuất ghi chú sang file `.md` chuẩn (kèm frontmatter tiêu đề/tag), `.html` độc lập hoặc in/xuất **PDF** sạch đẹp với `@media print` (tự động ẩn sidebar và thanh công cụ).

---

## 6. ĐỀ XUẤT CHIẾN LƯỢC DEPLOY & CI/CD TỐT HƠN

### 6.1. Đánh giá cách Deploy cũ
- Web chính deploy lên shared hosting miễn phí (`http://ghichucuatoi.gt.tc/public/`): URL bị lộ `/public/`, phải upload thủ công, `.env` bật `APP_DEBUG=true`, phụ thuộc route `/tao-link-anh`, file ảnh lưu trên ổ đĩa cục bộ dễ mất khi chuyển host.
- Socket Server deploy tách rời trên Render Free (`https://socket-server-i95i.onrender.com`): bị ngủ đông (cold start 30–60 giây) nếu 15 phút không có kết nối.
- GitHub Actions `tests.yml` cấu hình chạy trên nhánh `master`, trong khi repo dùng nhánh `main` nên workflow không tự kích hoạt khi push.

### 6.2. Kiến trúc Deploy V2 đề xuất (Zero-Ops, Độ trễ thấp, Tự động 100%)
- **Frontend & API Server (Next.js):** Deploy lên **Vercel** (gói Hobby miễn phí rất mạnh: HTTPS tự động, Edge CDN toàn cầu tại VN/Singapore, tự tạo **Preview URL** riêng cho từng Pull Request để test trước khi merge vào `main`). *(Phương án thay thế tương đương: Cloudflare Pages + OpenNext).*
- **Database + Auth + Storage + Realtime:** **Supabase** chọn region **Singapore (`ap-southeast-1`)** để đạt độ trễ mạng thấp nhất về Việt Nam (~30–45ms) và không bị cold-start WebSocket như Render Free.
- **Gửi Email thông báo chia sẻ:** **Resend** (gói Free 3.000 email/tháng, API REST đơn giản, loại bỏ hoàn toàn việc để mật khẩu Gmail cá nhân trong `.env`).
- **Quy trình CI/CD qua GitHub Actions (`.github/workflows/ci.yml`):**
  1. Kích hoạt tự động trên mọi Push/PR vào `main` và `v2-*`.
  2. Chạy tuần tự: `pnpm lint` → `pnpm typecheck` (`tsc --noEmit`) → `pnpm test` (Vitest) → `pnpm build` → Playwright E2E smoke test.
  3. Khi merge vào `main`: tự động chạy `supabase db push` (migrate schema an toàn) và Vercel tự động build + promote bản production.

### 6.3. Cấu hình Biến Môi Trường (`.env`) An Toàn
Tuyệt đối phân tách biến **Công khai (`NEXT_PUBLIC_*`)** và **Bí mật (Server-only)** trên Vercel Dashboard (không bao giờ commit `.env.local` lên Git):

```env
# --- Công khai (Client được phép đọc) ---
NEXT_PUBLIC_APP_URL=https://tdtu-notes.vercel.app
NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ... # An toàn vì đã có RLS bảo vệ từng dòng dữ liệu

# --- Bí mật (CHỈ chạy trên Server/API, KHÔNG dùng tiền tố NEXT_PUBLIC_) ---
SUPABASE_SERVICE_ROLE_KEY=eyJ...     # Dùng cho tác vụ server như Public Share / Cleanup
NOTE_LOCK_JWT_SECRET=<random-64-hex> # Ký cookie xác thực mở khóa ghi chú có mật khẩu
RESEND_API_KEY=re_...                # Gửi email mời cộng tác không cần SMTP Gmail cá nhân
EMAIL_FROM="TDTU Notes <noreply@yourdomain.com>"
```

**Việc cần làm ngay cho bảo mật v1 cũ:** Thu hồi/đổi App Password Gmail từng lưu trong `.env` cũ và tạo `APP_KEY` / secret hoàn toàn mới cho v2.

---

## 7. LỘ TRÌNH THỰC THI SONG SONG (5 GÓI CÔNG VIỆC ĐỘC LẬP)

Để bạn có thể chạy **đa Agent song song** ở bước tiếp theo mà **không bị xung đột file (merge conflict)**, toàn bộ khối lượng công việc được chia thành **5 gói sở hữu thư mục riêng biệt**:

> **Nguyên tắc điều phối:** Chạy **Gói 1** trước tiên để chốt khung dự án Next.js + Schema + TypeScript Interfaces chung. Ngay sau khi Gói 1 hoàn tất, **Gói 2, Gói 3, Gói 4 và Gói 5 chạy song song hoàn toàn** cùng lúc!

```mermaid
flowchart TD
    P1["Gói 1: Nền tảng, Schema Supabase, Auth & Interfaces (Chạy trước)"]
    P1 --> P2["Gói 2: Design System, App Shell, Dashboard & Ctrl+K"]
    P1 --> P3["Gói 3: CRDT Yjs, Offline IndexedDB & Sync/Search API"]
    P1 --> P4["Gói 4: Tiptap Block Editor, Slash Menu, Media & Export"]
    P1 --> P5["Gói 5: Bảo mật Khóa MK, Chia sẻ, PWA & CI/CD Deploy"]
```

| Gói công việc | Nhiệm vụ chính | Nhóm file sở hữu độc quyền (Không giao nhau) | Hợp đồng giao diện (Interfaces) |
| :--- | :--- | :--- | :--- |
| **Gói 1: Foundation, DB & Auth** *(Chạy đầu tiên)* | - Lưu trữ/dọn cấu trúc legacy sang thư mục tham khảo hoặc thay thế bằng Next.js 15/16 + TS + Tailwind v4<br>- Viết toàn bộ migration SQL + RLS Policies trên Supabase<br>- Cấu hình Supabase Auth (Đăng nhập, Đăng ký, Xác thực email, Hồ sơ)<br>- Định nghĩa toàn bộ TypeScript types dùng chung | `package.json`, `tsconfig.json`, `next.config.ts`, `.gitignore`, `.env.example`<br>`supabase/migrations/*.sql`<br>`src/types/*.ts`<br>`src/lib/supabase/*`, `src/lib/env.ts`, `middleware.ts`<br>`src/app/(auth)/*`, `src/app/layout.tsx` | **Xuất (Produces):** `Database` types, `NoteRecord`, `FolderRecord`, `TagRecord`, `NoteShareRecord`, `SyncStatus`, `createClient()` (browser/server) |
| **Gói 2: Design System & Workspace UI** *(Song song sau Gói 1)* | - Hiện thực hóa toàn bộ token trong `DESIGN.md` (Light/Dark, `Be Vietnam Pro`, `Literata`, `JetBrains Mono`)<br>- Xây bộ UI Primitives (Button, Input, Dialog, Drawer, Badge, Skeleton, Toast)<br>- Xây App Shell 3 vùng responsive (Sidebar Folders/Tags/Trash + Mobile Drawer)<br>- Dashboard Grid/List, ghim ghi chú, Thùng rác khôi phục & Command Palette `Ctrl+K` | `src/app/globals.css`, `src/styles/tokens.css`<br>`src/components/ui/*`<br>`src/components/layout/*`<br>`src/components/command-palette/*`<br>`src/components/dashboard/*`<br>`src/app/page.tsx`, `src/app/(app)/layout.tsx`, `src/app/(app)/notes/page.tsx`, `src/app/(app)/settings/page.tsx` | **Nhận:** Types từ `src/types/*`<br>**Xuất:** `<AppShell>`, `<CommandPalette>`, `<NoteCard>`, `<ThemeProvider>` |
| **Gói 3: CRDT Real-time, Offline & Data API** *(Song song sau Gói 1)* | - Viết `SupabaseYjsProvider` kết nối `Y.Doc` với Supabase Private Broadcast + Presence Awareness<br>- Tích hợp `y-indexeddb` lưu offline cục bộ & tự hợp nhất khi có mạng<br>- API lưu snapshot `ydoc_state` + tạo `note_versions` + tìm kiếm Full-Text Search tiếng Việt (`unaccent`)<br>- Hook `useNoteSync` & `usePresence` + Vitest test cho CRDT merge | `src/lib/collab/*` (`yjs-provider.ts`, `indexeddb.ts`, `awareness.ts`)<br>`src/lib/sync/*`<br>`src/hooks/useNoteSync.ts`, `src/hooks/usePresence.ts`<br>`src/app/api/notes/route.ts`, `src/app/api/notes/[id]/route.ts`, `src/app/api/notes/[id]/versions/route.ts`, `src/app/api/search/route.ts` | **Nhận:** `NoteRecord`, `SyncStatus`<br>**Xuất:** `useNoteSync(noteId)` trả về `{ ydoc, provider, status, collaborators, saveSnapshot }`, API `/api/notes/*` |
| **Gói 4: Block Editor, Media & Export** *(Song song sau Gói 1)* | - Xây trình soạn thảo Tiptap gắn với `ydoc` & `CollaborationCursor`<br>- Slash Command menu (`/h1`, `/todo`, `/code`, `/callout`, `/table`, `/image`) + Bubble Bar<br>- Kéo-thả / dán ảnh upload thẳng lên Supabase Storage (không F5)<br>- Ngăn kéo Lịch sử phiên bản + Bộ xuất file Markdown / HTML / Print-PDF | `src/components/editor/*` (`NoteEditor.tsx`, `SlashMenu.tsx`, `BubbleToolbar.tsx`, `PresencePill.tsx`, `VersionHistoryDrawer.tsx`, `AttachmentsDrawer.tsx`)<br>`src/lib/export/*` (`toMarkdown.ts`, `toHtml.ts`, `printStyles.css`)<br>`src/app/(app)/notes/[id]/page.tsx` | **Nhận:** `useNoteSync` từ Gói 3, UI primitives từ Gói 2 (hoặc prop chuẩn)<br>**Xuất:** `<NoteEditor>`, `<ExportMenu>` |
| **Gói 5: Bảo mật, Chia sẻ, PWA & CI/CD** *(Song song sau Gói 1)* | - Khóa mật khẩu ghi chú + signed HTTP-only unlock cookie + API kiểm tra quyền trước khi mở Realtime<br>- Chia sẻ qua Email (Resend async) & Public Share Link (`viewer`/`editor`) tại `/share/[token]`<br>- PWA Service Worker (Serwist) + `manifest.webmanifest`<br>- GitHub Actions CI/CD + Playwright E2E test suite | `src/lib/security/*` (`note-lock.ts`, `sanitize.ts`)<br>`src/lib/email/*`<br>`src/components/share/*`, `src/components/lock/*`<br>`src/app/api/notes/[id]/lock/*`, `src/app/api/share/*`<br>`src/app/share/[token]/page.tsx`<br>`public/sw.js`, `public/manifest.webmanifest`<br>`.github/workflows/ci.yml`, `tests/*` | **Nhận:** `NoteRecord` từ `src/types/*`<br>**Xuất:** `<ShareDialog>`, `<NoteLockGate>`, API `/api/notes/[id]/lock`, `/api/share/*`, bộ test CI |

---

## 8. CÁC ĐIỂM CẦN BẠN XÁC NHẬN TRƯỚC KHI TRIỂN KHAI

1. **Chuyển sang Next.js (TypeScript) + Supabase:** Bạn có đồng ý nâng cấp hoàn toàn lên **Next.js App Router + TypeScript + Tiptap + Yjs + Supabase** (thay cho Laravel + Summernote + Render Socket cũ) không? *(Lưu ý: Nhánh `main` vẫn giữ nguyên bản Laravel v1 để đối chiếu/nộp bài cũ bất kỳ lúc nào).*
2. **Dữ liệu cũ (nếu có):** Dự án v2 sẽ dùng database PostgreSQL mới trên Supabase. Bạn có cần viết thêm script migrate dữ liệu mẫu/ghi chú từ SQLite/MySQL cũ sang Supabase không, hay bắt đầu sạch với seed data mới?
3. **Thẩm mỹ `DESIGN.md`:** Phong cách *"The Quiet Study Desk"* (Light `#FAF9F6` / Dark `#16181D`, điểm nhấn Cobalt Ink `#2554C7`, font `Be Vietnam Pro` + `Literata` + `JetBrains Mono`) đã đúng gu bạn mong muốn chưa?

> **Đang dừng tại đây chờ bạn đọc và duyệt `MASTER_UPGRADE_PLAN.md` cùng `DESIGN.md` trước khi bắt đầu code Gói 1.**
