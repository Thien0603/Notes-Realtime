# Hướng Dẫn Cài Đặt & Triển Khai QuietDesk

Tài liệu này hướng dẫn từng bước từ đầu để thiết lập cơ sở dữ liệu **Supabase**, chạy ứng dụng **QuietDesk** trên máy cá nhân (`localhost:3000`), nạp dữ liệu mẫu và triển khai tự động lên **Vercel**.

---

## Mục lục

1. [Chuẩn bị tài khoản & công cụ](#1-chuẩn-bị-tài-khoản--công-cụ)
2. [Tạo Project Supabase tại Singapore (`ap-southeast-1`)](#2-tạo-project-supabase-tại-singapore-ap-southeast-1)
3. [Chạy SQL Migration khởi tạo Database, RLS & Realtime](#3-chạy-sql-migration-khởi-tạo-database-rls--realtime)
4. [Cấu hình Authentication (Đăng nhập / Đăng ký)](#4-cấu-hình-authentication-đăng-nhập--đăng-ký)
5. [Lấy API Keys & tạo file `.env.local`](#5-lấy-api-keys--tạo-file-envlocal)
6. [Cài đặt thư viện & chạy thử trên máy cá nhân](#6-cài-đặt-thư-viện--chạy-thử-trên-máy-cá-nhân)
7. [Chèn 3 ghi chú mẫu hoặc Migrate dữ liệu từ v1](#7-chèn-3-ghi-chú-mẫu-hoặc-migrate-dữ-liệu-từ-v1)
8. [Cấu hình Resend gửi email chia sẻ (Tùy chọn)](#8-cấu-hình-resend-gửi-email-chia-sẻ-tùy-chọn)
9. [Deploy tự động lên Vercel & GitHub Actions CI/CD](#9-deploy-tự-động-lên-vercel--github-actions-cicd)

---

## 1. Chuẩn bị tài khoản & công cụ

- **Node.js 20+ hoặc 22+** (kiểm tra bằng `node -v`) và `npm`.
- Tài khoản **GitHub** (để lưu mã nguồn và chạy CI/CD).
- Tài khoản **Supabase** miễn phí tại [https://supabase.com](https://supabase.com).
- Tài khoản **Vercel** miễn phí tại [https://vercel.com](https://vercel.com) (đăng nhập bằng GitHub).
- *(Tùy chọn)* Tài khoản **Resend** tại [https://resend.com](https://resend.com) nếu muốn gửi email thông báo khi chia sẻ ghi chú.

---

## 2. Tạo Project Supabase tại Singapore (`ap-southeast-1`)

1. Đăng nhập vào [Supabase Dashboard](https://supabase.com/dashboard).
2. Nhấn **New project**.
3. Chọn Organization của bạn và điền thông tin:
   - **Name:** `quietdesk` (hoặc tên tùy ý).
   - **Database Password:** Đặt mật khẩu mạnh và lưu lại cẩn thận.
   - **Region:** Chọn **Southeast Asia (Singapore) — `ap-southeast-1`** để đạt độ trễ thấp nhất tại Việt Nam (~30–50ms).
4. Nhấn **Create new project** và chờ khoảng 1–2 phút để Supabase khởi tạo hoàn tất.

---

## 3. Chạy SQL Migration khởi tạo Database, RLS & Realtime

1. Trong menu bên trái của Supabase Project, chọn **SQL Editor**.
2. Nhấn **New query**.
3. Mở file [`supabase/migrations/20261201000001_initial_schema.sql`](./supabase/migrations/20261201000001_initial_schema.sql) trong mã nguồn dự án và **copy toàn bộ nội dung**.
4. Dán vào khung SQL Editor của Supabase và nhấn **Run** (hoặc `Ctrl+Enter`).
5. Đảm bảo kết quả trả về thành công (không có lỗi đỏ). Script này tự động tạo:
   - Các bảng `profiles`, `folders`, `notes`, `tags`, `note_tags`, `note_shares`, `note_versions`, `note_attachments`.
   - Extension `unaccent` và chỉ mục Full-Text Search tiếng Việt không dấu.
   - Row Level Security (RLS) cho từng bảng, Storage bucket (`note-assets`, `avatars`) và Realtime Private Channel Authorization.

---

## 4. Cấu hình Authentication (Đăng nhập / Đăng ký)

1. Vào **Authentication** -> **URL Configuration** trong Supabase Dashboard:
   - **Site URL:**
     - Khi chạy local: `http://localhost:3000`
     - Khi đã deploy Vercel: đổi thành `https://ten-du-an-cua-ban.vercel.app`
   - **Redirect URLs:** Thêm cả hai đường dẫn sau:
     - `http://localhost:3000/auth/callback`
     - `https://ten-du-an-cua-ban.vercel.app/auth/callback`
2. *(Khuyên dùng khi phát triển local)* Vào **Authentication** -> **Providers** -> **Email**:
   - Nếu muốn test đăng ký nhanh không cần xác nhận hộp thư, bạn có thể tạm tắt **Confirm email** trong môi trường phát triển, sau đó bật lại khi lên production.

---

## 5. Lấy API Keys & tạo file `.env.local`

1. Trong Supabase Dashboard, vào **Project Settings** (biểu tượng bánh răng) -> **API** (hoặc **Data API / API Keys**).
2. Sao chép 3 giá trị sau:
   - **Project URL** -> gán vào `NEXT_PUBLIC_SUPABASE_URL`
   - **anon public key** -> gán vào `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - **service_role secret key** -> gán vào `SUPABASE_SERVICE_ROLE_KEY`

> **CẢNH BÁO BẢO MẬT:** Tuyệt đối **KHÔNG** thêm tiền tố `NEXT_PUBLIC_` vào `SUPABASE_SERVICE_ROLE_KEY`, `NOTE_LOCK_JWT_SECRET`, hoặc `RESEND_API_KEY`, và **KHÔNG** commit file `.env.local` lên Git.

3. Sao chép file mẫu `.env.example` thành `.env.local`:
   ```bash
   cp .env.example .env.local
   ```
4. Tạo khóa bí mật ngẫu nhiên cho `NOTE_LOCK_JWT_SECRET` (dùng để ký HTTP-only cookie mở khóa ghi chú):
   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```
5. Mở `.env.local` và điền đầy đủ:
   ```env
   NEXT_PUBLIC_APP_URL=http://localhost:3000
   NEXT_PUBLIC_SUPABASE_URL=https://xxxxxxxxxxxx.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
   SUPABASE_SERVICE_ROLE_KEY=eyJ...
   NOTE_LOCK_JWT_SECRET=<chuoi-64-ky-tu-vua-tao>
   RESEND_API_KEY=
   EMAIL_FROM="QuietDesk <onboarding@resend.dev>"
   ```

---

## 6. Cài đặt thư viện & chạy thử trên máy cá nhân

Tại thư mục gốc của dự án:

```bash
npm install
npm run dev
```

Mở trình duyệt tại `http://localhost:3000`, đăng ký một tài khoản mới (ví dụ `name@company.com`) để hệ thống tự tạo bản ghi `profiles`.

Để chạy kiểm tra chất lượng trước khi push code:

```bash
npm run typecheck
npm run lint
npm run test
npm run build
```

---

## 7. Chèn 3 ghi chú mẫu hoặc Migrate dữ liệu từ v1

### Chèn 3 ghi chú mẫu (Onboarding / Demo)
Sau khi bạn đã đăng ký ít nhất 1 tài khoản trong Supabase, chạy lệnh sau để chèn 3 ghi chú mẫu (có sẵn Checklist, Bảng và Code Block):

```bash
npm run seed:samples -- --user-email name@company.com
```

### Chuyển dữ liệu từ phiên bản Laravel v1 (Tùy chọn)
Nếu bạn có file SQLite cũ của v1 tại `legacy/database.sqlite`:

```bash
npm run migrate:legacy -- --sqlite legacy/database.sqlite
```

---

## 8. Cấu hình Resend gửi email chia sẻ (Tùy chọn)

Tính năng gửi email qua **Resend** hoàn toàn **không bắt buộc**:
- Nếu bạn **để trống** `RESEND_API_KEY`, người dùng vẫn đăng ký, đăng nhập (qua email mặc định của Supabase) và chia sẻ ghi chú theo email/link công khai bình thường mà **không bị lỗi crash**. Giao diện chia sẻ sẽ hiển thị ghi chú nhẹ nhắc người dùng gửi link trực tiếp.
- Khi muốn bật email thông báo chia sẻ tự động:
  1. Tạo API Key tại [Resend Dashboard](https://resend.com/api-keys).
  2. Điền `RESEND_API_KEY=re_...` và `EMAIL_FROM="QuietDesk <noreply@ten-mien-cua-ban.com>"` vào `.env.local` và Vercel Environment Variables.

---

## 9. Deploy tự động lên Vercel & GitHub Actions CI/CD

### A. GitHub Actions CI
Repository đã có sẵn workflow tại `.github/workflows/ci.yml`. Mỗi lần bạn `push` hoặc mở `pull_request` lên nhánh `main` hoặc `v2-*`, GitHub Actions sẽ tự động chạy:
- `npm run typecheck`
- `npm run lint`
- `npm run test`
- `npm run build`

### B. Triển khai lên Vercel
1. Truy cập [Vercel Dashboard](https://vercel.com/new) -> **Import Git Repository** -> chọn repository dự án của bạn.
2. Chọn nhánh triển khai (ví dụ `v2-complete-redesign` hoặc `main` sau khi merge).
3. Trong mục **Environment Variables**, thêm toàn bộ các biến từ `.env.local` (nhớ cập nhật `NEXT_PUBLIC_APP_URL` thành domain `.vercel.app` thực tế của bạn và tạo một `NOTE_LOCK_JWT_SECRET` riêng cho production).
4. Nhấn **Deploy**.
5. Sau khi có domain chính thức `https://ten-du-an.vercel.app`, quay lại **Supabase -> Authentication -> URL Configuration** để cập nhật `Site URL` và `Redirect URLs` tương ứng.
