import type { ReactNode } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  CheckSquare,
  FileText,
  Globe,
  Lock,
  Square,
  User,
} from "lucide-react";
import { isSupabaseConfigured } from "@/lib/env";
import { sanitizeExternalUrl } from "@/lib/security/sanitize";
import { createAdminClient } from "@/lib/supabase/server";
import type { Json } from "@/types/database";

export const dynamic = "force-dynamic";

interface ProseMirrorMark {
  type: string;
  attrs?: Record<string, unknown>;
}

interface ProseMirrorNode {
  type: string;
  attrs?: Record<string, unknown>;
  content?: ProseMirrorNode[];
  marks?: ProseMirrorMark[];
  text?: string;
}

const TOKEN_REGEX = /^[A-Za-z0-9_-]{16,128}$/;

function parseProseMirrorDoc(json: Json | null | undefined): ProseMirrorNode {
  if (
    json &&
    typeof json === "object" &&
    !Array.isArray(json) &&
    "type" in json &&
    json.type === "doc"
  ) {
    return json as unknown as ProseMirrorNode;
  }

  return {
    type: "doc",
    content: [{ type: "paragraph" }],
  };
}

function renderTextWithMarks(
  text: string,
  marks: ProseMirrorMark[] | undefined,
  key: string,
): ReactNode {
  if (!marks || marks.length === 0) {
    return text;
  }

  return marks.reduce<ReactNode>((acc, mark, index) => {
    const markKey = `${key}-m-${index}`;
    switch (mark.type) {
      case "bold":
        return (
          <strong key={markKey} className="font-semibold text-[var(--color-ink-primary)]">
            {acc}
          </strong>
        );
      case "italic":
        return (
          <em key={markKey} className="italic">
            {acc}
          </em>
        );
      case "strike":
        return (
          <s key={markKey} className="line-through opacity-75">
            {acc}
          </s>
        );
      case "code":
        return (
          <code
            key={markKey}
            className="rounded-[4px] border border-[var(--color-border)] bg-[var(--color-rail)] px-1.5 py-0.5 font-mono text-[0.875em] text-[var(--color-ink-primary)]"
          >
            {acc}
          </code>
        );
      case "highlight":
        return (
          <mark
            key={markKey}
            className="rounded-[4px] bg-[var(--color-primary-soft)] px-1 text-[var(--color-ink-primary)]"
          >
            {acc}
          </mark>
        );
      case "link": {
        const href = sanitizeExternalUrl(
          typeof mark.attrs?.href === "string" ? mark.attrs.href : null,
        );
        if (!href) return acc;
        return (
          <a
            key={markKey}
            href={href}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="font-medium text-[var(--color-primary)] underline decoration-[var(--color-primary)]/40 underline-offset-2 hover:decoration-[var(--color-primary)]"
          >
            {acc}
          </a>
        );
      }
      default:
        return acc;
    }
  }, text);
}

function renderProseMirrorNodes(
  nodes: ProseMirrorNode[] | undefined,
  prefix: string,
): ReactNode {
  if (!nodes || nodes.length === 0) return null;

  return nodes.map((node, index) => {
    const key = `${prefix}-${index}`;

    if (node.type === "text") {
      return (
        <span key={key}>
          {renderTextWithMarks(node.text ?? "", node.marks, key)}
        </span>
      );
    }

    if (node.type === "hardBreak") {
      return <br key={key} />;
    }

    if (node.type === "horizontalRule") {
      return (
        <hr
          key={key}
          className="my-6 border-0 border-t border-[var(--color-border)]"
        />
      );
    }

    if (node.type === "heading") {
      const rawLevel = Number(node.attrs?.level ?? 2);
      const level = rawLevel === 1 || rawLevel === 2 || rawLevel === 3 ? rawLevel : 2;
      const children = renderProseMirrorNodes(node.content, key);

      if (level === 1) {
        return (
          <h2
            key={key}
            className="mt-8 mb-3 text-2xl font-bold tracking-tight text-[var(--color-ink-primary)]"
          >
            {children}
          </h2>
        );
      }
      if (level === 2) {
        return (
          <h3
            key={key}
            className="mt-6 mb-2.5 text-xl font-semibold tracking-tight text-[var(--color-ink-primary)]"
          >
            {children}
          </h3>
        );
      }
      return (
        <h4
          key={key}
          className="mt-5 mb-2 text-lg font-semibold text-[var(--color-ink-primary)]"
        >
          {children}
        </h4>
      );
    }

    if (node.type === "paragraph") {
      const children = renderProseMirrorNodes(node.content, key);
      return (
        <p
          key={key}
          className="my-3 text-base leading-[1.7] text-[var(--color-ink-primary)]"
        >
          {children ?? <span className="inline-block h-4" />}
        </p>
      );
    }

    if (node.type === "blockquote") {
      return (
        <blockquote
          key={key}
          className="my-4 border-l-2 border-[var(--color-primary)] bg-[var(--color-rail)]/60 py-1 pr-4 pl-4 text-[var(--color-ink-secondary)]"
        >
          {renderProseMirrorNodes(node.content, key)}
        </blockquote>
      );
    }

    if (node.type === "codeBlock") {
      const codeText = (node.content ?? [])
        .map((child) => child.text ?? "")
        .join("");
      const language =
        typeof node.attrs?.language === "string" && node.attrs.language
          ? node.attrs.language
          : "text";

      return (
        <div
          key={key}
          className="my-4 overflow-hidden rounded-[10px] border border-[var(--color-border)] bg-[var(--color-rail)]"
        >
          <div className="border-b border-[var(--color-border)] px-3.5 py-1.5 font-mono text-xs text-[var(--color-ink-muted)]">
            {language}
          </div>
          <pre className="overflow-x-auto p-3.5 font-mono text-sm leading-relaxed text-[var(--color-ink-primary)]">
            <code>{codeText}</code>
          </pre>
        </div>
      );
    }

    if (node.type === "bulletList") {
      return (
        <ul
          key={key}
          className="my-3 list-disc space-y-1.5 pl-6 text-[var(--color-ink-primary)]"
        >
          {renderProseMirrorNodes(node.content, key)}
        </ul>
      );
    }

    if (node.type === "orderedList") {
      return (
        <ol
          key={key}
          className="my-3 list-decimal space-y-1.5 pl-6 text-[var(--color-ink-primary)]"
        >
          {renderProseMirrorNodes(node.content, key)}
        </ol>
      );
    }

    if (node.type === "listItem") {
      return (
        <li key={key} className="leading-[1.65] [&>p]:my-1">
          {renderProseMirrorNodes(node.content, key)}
        </li>
      );
    }

    if (node.type === "taskList") {
      return (
        <ul key={key} className="my-3 space-y-2 pl-1">
          {renderProseMirrorNodes(node.content, key)}
        </ul>
      );
    }

    if (node.type === "taskItem") {
      const checked = Boolean(node.attrs?.checked);
      return (
        <li key={key} className="flex items-start gap-2.5">
          <span
            aria-label={checked ? "Đã hoàn thành" : "Chưa hoàn thành"}
            className={`mt-1 shrink-0 ${
              checked
                ? "text-[var(--color-primary)]"
                : "text-[var(--color-ink-muted)]"
            }`}
          >
            {checked ? (
              <CheckSquare className="h-4 w-4" strokeWidth={1.5} />
            ) : (
              <Square className="h-4 w-4" strokeWidth={1.5} />
            )}
          </span>
          <div
            className={`min-w-0 flex-1 [&>p]:my-0 ${
              checked ? "text-[var(--color-ink-muted)] line-through" : ""
            }`}
          >
            {renderProseMirrorNodes(node.content, key)}
          </div>
        </li>
      );
    }

    if (node.type === "table") {
      return (
        <div
          key={key}
          className="my-5 overflow-x-auto rounded-[10px] border border-[var(--color-border)] bg-[var(--color-surface)]"
        >
          <table className="w-full border-collapse text-left text-sm">
            <tbody>{renderProseMirrorNodes(node.content, key)}</tbody>
          </table>
        </div>
      );
    }

    if (node.type === "tableRow") {
      return (
        <tr
          key={key}
          className="border-b border-[var(--color-border)] last:border-b-0"
        >
          {renderProseMirrorNodes(node.content, key)}
        </tr>
      );
    }

    if (node.type === "tableHeader") {
      return (
        <th
          key={key}
          className="border-r border-[var(--color-border)] bg-[var(--color-rail)] px-3 py-2 font-semibold text-[var(--color-ink-primary)] last:border-r-0 [&>p]:my-0"
        >
          {renderProseMirrorNodes(node.content, key)}
        </th>
      );
    }

    if (node.type === "tableCell") {
      return (
        <td
          key={key}
          className="border-r border-[var(--color-border)] px-3 py-2 text-[var(--color-ink-primary)] last:border-r-0 [&>p]:my-0"
        >
          {renderProseMirrorNodes(node.content, key)}
        </td>
      );
    }

    if (node.type === "image") {
      const safeSrc = sanitizeExternalUrl(
        typeof node.attrs?.src === "string" ? node.attrs.src : null,
      );
      if (!safeSrc) return null;
      const altText =
        typeof node.attrs?.alt === "string" ? node.attrs.alt : "Hình ảnh đính kèm";

      return (
        <figure key={key} className="my-5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={safeSrc}
            alt={altText}
            loading="lazy"
            className="max-h-[480px] w-auto rounded-[10px] border border-[var(--color-border)] object-contain"
          />
          {altText && altText !== "Hình ảnh đính kèm" ? (
            <figcaption className="mt-1.5 text-xs text-[var(--color-ink-muted)]">
              {altText}
            </figcaption>
          ) : null}
        </figure>
      );
    }

    return (
      <div key={key} className="my-2">
        {renderProseMirrorNodes(node.content, key)}
      </div>
    );
  });
}

function StatusView({
  title,
  description,
  icon,
  actionHref = "/",
  actionLabel = "Về trang chủ",
}: {
  title: string;
  description: string;
  icon: ReactNode;
  actionHref?: string;
  actionLabel?: string;
}) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[var(--color-canvas)] px-4 py-12">
      <div className="w-full max-w-md rounded-[14px] border border-[var(--color-border)] bg-[var(--color-surface)] p-7">
        <div className="inline-flex h-10 w-10 items-center justify-center rounded-[10px] border border-[var(--color-border)] bg-[var(--color-rail)]">
          {icon}
        </div>
        <h1 className="mt-5 text-xl font-bold tracking-tight text-[var(--color-ink-primary)]">
          {title}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[var(--color-ink-secondary)]">
          {description}
        </p>
        <div className="mt-6">
          <Link
            href={actionHref}
            className="inline-flex items-center gap-2 rounded-[6px] bg-[var(--color-primary)] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[var(--color-primary-hover)]"
          >
            {actionLabel}
            <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
          </Link>
        </div>
      </div>
    </main>
  );
}

interface SharedNotePageProps {
  params: Promise<{ token: string }>;
}

export default async function SharedNotePage({ params }: SharedNotePageProps) {
  if (!isSupabaseConfigured() || !process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) {
    return (
      <StatusView
        icon={
          <AlertTriangle
            className="h-5 w-5 text-[var(--color-offline)]"
            strokeWidth={1.5}
          />
        }
        title="Chưa cấu hình khóa máy chủ cho liên kết công khai"
        description="Vui lòng cấu hình SUPABASE_SERVICE_ROLE_KEY trong tệp .env.local hoặc biến môi trường triển khai để mở ghi chú chia sẻ công khai."
      />
    );
  }

  const { token } = await params;
  if (!TOKEN_REGEX.test(token)) {
    return (
      <StatusView
        icon={
          <AlertTriangle
            className="h-5 w-5 text-[var(--color-danger)]"
            strokeWidth={1.5}
          />
        }
        title="Liên kết chia sẻ không hợp lệ"
        description="Đường dẫn bạn vừa truy cập không đúng định dạng hoặc đã bị thu hồi."
      />
    );
  }

  const admin = createAdminClient();
  const { data: note, error } = await admin
    .from("notes")
    .select(
      "id, user_id, title, content_json, content_text, deleted_at, password_hash, public_share_role, updated_at",
    )
    .eq("public_share_token", token)
    .maybeSingle();

  if (error || !note || note.deleted_at !== null) {
    return (
      <StatusView
        icon={
          <FileText
            className="h-5 w-5 text-[var(--color-ink-muted)]"
            strokeWidth={1.5}
          />
        }
        title="Không tìm thấy ghi chú được chia sẻ"
        description="Liên kết này có thể đã bị chủ sở hữu tắt, tạo mới hoặc ghi chú đã được chuyển vào Thùng rác."
      />
    );
  }

  if (note.password_hash) {
    return (
      <StatusView
        icon={
          <Lock className="h-5 w-5 text-[var(--color-danger)]" strokeWidth={1.5} />
        }
        title="Ghi chú đang được khóa bằng mật khẩu"
        description="Chủ sở hữu đã đặt mật khẩu bảo vệ cho ghi chú này nên liên kết công khai tạm thời bị khóa. Nếu bạn được mời cộng tác riêng, hãy đăng nhập để mở khóa."
        actionHref={`/login?next=${encodeURIComponent(`/notes/${note.id}`)}`}
        actionLabel="Đăng nhập để mở khóa"
      />
    );
  }

  const { data: author } = await admin
    .from("profiles")
    .select("display_name")
    .eq("id", note.user_id)
    .maybeSingle();

  const doc = parseProseMirrorDoc(note.content_json);
  const updatedFormatted = new Intl.DateTimeFormat("vi-VN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(note.updated_at));

  const isEditorLink = note.public_share_role === "editor";
  const collaborateHref = `/login?next=${encodeURIComponent(`/notes/${note.id}`)}`;

  return (
    <div className="min-h-screen bg-[var(--color-canvas)] text-[var(--color-ink-primary)]">
      <header className="sticky top-0 z-20 border-b border-[var(--color-border)] bg-[var(--color-canvas)]/95 backdrop-blur-sm">
        <div className="mx-auto flex h-12 max-w-5xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <Link
              href="/"
              className="inline-flex shrink-0 items-center gap-2 text-sm font-semibold text-[var(--color-ink-primary)] hover:text-[var(--color-primary)]"
            >
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-[6px] bg-[var(--color-primary)] text-white">
                <FileText className="h-3.5 w-3.5" strokeWidth={1.5} />
              </span>
              <span>QuietDesk</span>
            </Link>
            <span className="text-[var(--color-border)]">/</span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-primary-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--color-primary)]">
              <Globe className="h-3 w-3" strokeWidth={1.5} />
              {isEditorLink ? "Công khai • Cho phép cộng tác" : "Công khai • Chỉ đọc"}
            </span>
          </div>

          <Link
            href={collaborateHref}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-[6px] bg-[var(--color-primary)] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[var(--color-primary-hover)]"
          >
            Đăng nhập để cộng tác
            <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-[70ch] px-5 pt-10 pb-28 sm:px-6">
        <article>
          <header className="border-b border-[var(--color-border)] pb-6">
            <h1 className="text-[1.75rem] leading-[1.25] font-bold tracking-[-0.02em] text-[var(--color-ink-primary)]">
              {note.title || "Ghi chú chưa có tên"}
            </h1>
            <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-[var(--color-ink-muted)]">
              <span className="inline-flex items-center gap-1.5">
                <User className="h-3.5 w-3.5" strokeWidth={1.5} />
                {author?.display_name ?? "Thành viên QuietDesk"}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5" strokeWidth={1.5} />
                Cập nhật: {updatedFormatted}
              </span>
            </div>
          </header>

          <div className="mt-6">
            {renderProseMirrorNodes(doc.content, "pm")}
          </div>
        </article>
      </main>
    </div>
  );
}
