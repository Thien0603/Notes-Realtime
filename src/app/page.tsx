import Link from "next/link";
import {
  ArrowRight,
  Command,
  FileText,
  Layers,
  Lock,
  RefreshCw,
} from "lucide-react";
import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

export default async function HomePage() {
  const configured = isSupabaseConfigured();
  let isAuthenticated = false;

  if (configured) {
    try {
      const supabase = await createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      isAuthenticated = Boolean(user);
    } catch {
      isAuthenticated = false;
    }
  }

  return (
    <main className="min-h-screen bg-[var(--color-canvas)] text-[var(--color-ink-primary)]">
      <div className="mx-auto flex max-w-5xl flex-col px-6 py-10 md:py-16">
        {/* Top Bar */}
        <header className="flex items-center justify-between border-b border-[var(--color-border)] pb-5">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] bg-[var(--color-primary)] text-white">
              <FileText className="h-4 w-4" strokeWidth={1.5} />
            </span>
            <span className="text-base font-semibold tracking-tight">
              QuietDesk
            </span>
          </Link>

          <nav className="flex items-center gap-2.5" aria-label="Tài khoản">
            {isAuthenticated ? (
              <Link
                href="/notes"
                className="inline-flex items-center gap-1.5 rounded-[6px] bg-[var(--color-primary)] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[var(--color-primary-hover)]"
              >
                <span>Mở không gian ghi chú</span>
                <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="rounded-[6px] px-3.5 py-2 text-sm font-medium text-[var(--color-ink-secondary)] transition-colors hover:bg-[var(--color-rail)] hover:text-[var(--color-ink-primary)]"
                >
                  Đăng nhập
                </Link>
                <Link
                  href="/register"
                  className="rounded-[6px] bg-[var(--color-primary)] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[var(--color-primary-hover)]"
                >
                  Bắt đầu miễn phí
                </Link>
              </>
            )}
          </nav>
        </header>

        {!configured && (
          <div
            role="status"
            className="mt-8 rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 text-sm text-[var(--color-ink-secondary)]"
          >
            <strong className="font-semibold text-[var(--color-ink-primary)]">
              Chưa cấu hình Supabase:
            </strong>{" "}
            Hãy sao chép <code>.env.example</code> thành <code>.env.local</code>{" "}
            và điền thông số Project URL / Anon Key từ Supabase Dashboard để
            kích hoạt đăng nhập và đồng bộ.
          </div>
        )}

        {/* Editorial Hero */}
        <section className="mt-14 max-w-2xl md:mt-20">
          <p className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-primary-soft)] px-3 py-1 text-xs font-semibold tracking-[0.02em] text-[var(--color-primary)]">
            <Layers className="h-3.5 w-3.5" strokeWidth={1.5} />
            The Quiet Study Desk • Yjs CRDT Real-Time
          </p>

          <h1 className="mt-5 text-3xl font-bold leading-[1.2] tracking-[-0.02em] md:text-[40px]">
            Bàn làm việc tĩnh lặng cho tri thức cá nhân và đội nhóm.
          </h1>

          <p className="mt-4 text-base leading-[1.68] text-[var(--color-ink-secondary)]">
            Không gian ghi chú &amp; tài liệu cộng tác tối ưu cho tiếng Việt: soạn thảo
            theo khối với lệnh <kbd className="rounded-[4px] border border-[var(--color-border)] bg-[var(--color-rail)] px-1.5 py-0.5 font-mono text-xs">/</kbd>,
            tìm kiếm tức thì với{" "}
            <kbd className="rounded-[4px] border border-[var(--color-border)] bg-[var(--color-rail)] px-1.5 py-0.5 font-mono text-xs">
              Ctrl+K
            </kbd>
            , lưu ngoại tuyến tự hợp nhất bằng Yjs CRDT và bảo vệ riêng tư từng
            tài liệu.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link
              href={isAuthenticated ? "/notes" : "/notes"}
              className="inline-flex items-center gap-2 rounded-[6px] bg-[var(--color-primary)] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--color-primary-hover)]"
            >
              <span>Vào không gian ghi chú</span>
              <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
            </Link>
            {!isAuthenticated && (
              <Link
                href="/login"
                className="rounded-[6px] border border-[var(--color-border)] bg-[var(--color-surface)] px-5 py-2.5 text-sm font-medium text-[var(--color-ink-primary)] transition-colors hover:bg-[var(--color-rail)]"
              >
                Đăng nhập tài khoản
              </Link>
            )}
          </div>
        </section>

        {/* Quiet Desk Highlights */}
        <section className="mt-16 grid gap-4 md:grid-cols-3">
          <div className="rounded-[14px] border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
            <RefreshCw
              className="h-5 w-5 text-[var(--color-primary)]"
              strokeWidth={1.5}
            />
            <h2 className="mt-3 text-base font-semibold tracking-[-0.01em]">
              Đồng bộ CRDT & Ngoại tuyến
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-[var(--color-ink-secondary)]">
              Viết liên tục ngay cả khi mất mạng với IndexedDB cục bộ; tự động
              hợp nhất không xung đột khi kết nối trở lại.
            </p>
          </div>

          <div className="rounded-[14px] border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
            <Command
              className="h-5 w-5 text-[var(--color-primary)]"
              strokeWidth={1.5}
            />
            <h2 className="mt-3 text-base font-semibold tracking-[-0.01em]">
              Điều hướng bàn phím nhanh
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-[var(--color-ink-secondary)]">
              Nhấn <code>Ctrl+K</code> để tìm kiếm tiếng Việt không dấu, mở
              nhanh thư mục hoặc đổi giao diện Sáng/Tối dịu mắt.
            </p>
          </div>

          <div className="rounded-[14px] border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
            <Lock
              className="h-5 w-5 text-[var(--color-primary)]"
              strokeWidth={1.5}
            />
            <h2 className="mt-3 text-base font-semibold tracking-[-0.01em]">
              Phân quyền & Khóa ghi chú
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-[var(--color-ink-secondary)]">
              Chia sẻ quyền xem hoặc chỉnh sửa theo thời gian thực, bảo mật tầng
              PostgreSQL RLS và đặt mật khẩu riêng cho tài liệu nhạy cảm.
            </p>
          </div>
        </section>

        <footer className="mt-16 border-t border-[var(--color-border)] pt-6 text-xs text-[var(--color-ink-muted)]">
          QuietDesk — Không gian tri thức cá nhân &amp; cộng tác thời gian thực.
        </footer>
      </div>
    </main>
  );
}
