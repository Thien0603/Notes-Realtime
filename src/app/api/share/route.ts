import type { SupabaseClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { sendShareNotificationEmail } from "@/lib/email/resend";
import { isSupabaseConfigured } from "@/lib/env";
import {
  generatePublicShareToken,
  isValidUuid,
  normalizeEmail,
} from "@/lib/security/sanitize";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database";

const shareInviteSchema = z.object({
  noteId: z.string().uuid("Mã ghi chú không hợp lệ."),
  email: z.string().email("Địa chỉ email không hợp lệ."),
  role: z.enum(["viewer", "editor"]).default("viewer"),
});

const shareDeleteSchema = z
  .object({
    noteId: z.string().uuid("Mã ghi chú không hợp lệ."),
    shareId: z.string().uuid("Mã quyền chia sẻ không hợp lệ.").optional(),
    email: z.string().email("Email không hợp lệ.").optional(),
  })
  .refine((data) => Boolean(data.shareId || data.email), {
    message: "Cần cung cấp shareId hoặc email để hủy chia sẻ.",
  });

const publicLinkPatchSchema = z.object({
  noteId: z.string().uuid("Mã ghi chú không hợp lệ."),
  enabled: z.boolean(),
  role: z.enum(["viewer", "editor"]).optional(),
  regenerate: z.boolean().optional(),
});

async function requireOwnedNote(noteId: string) {
  if (!isSupabaseConfigured()) {
    return {
      errorResponse: NextResponse.json(
        { error: "Hệ thống chưa cấu hình Supabase." },
        { status: 503 },
      ),
    };
  }

  if (!isValidUuid(noteId)) {
    return {
      errorResponse: NextResponse.json(
        { error: "Mã ghi chú không hợp lệ." },
        { status: 400 },
      ),
    };
  }

  const rawSupabase = await createClient();
  const supabase = rawSupabase as unknown as SupabaseClient<Database>;
  const {
    data: { user },
    error: authError,
  } = await rawSupabase.auth.getUser();

  if (authError || !user) {
    return {
      errorResponse: NextResponse.json(
        { error: "Bạn cần đăng nhập để quản lý chia sẻ." },
        { status: 401 },
      ),
    };
  }

  const { data: note, error: noteError } = await supabase
    .from("notes")
    .select(
      "id, user_id, title, deleted_at, password_hash, public_share_token, public_share_role",
    )
    .eq("id", noteId)
    .maybeSingle();

  if (noteError || !note) {
    return {
      errorResponse: NextResponse.json(
        { error: "Không tìm thấy ghi chú." },
        { status: 404 },
      ),
    };
  }

  if (note.user_id !== user.id) {
    return {
      errorResponse: NextResponse.json(
        { error: "Chỉ chủ sở hữu mới có quyền quản lý chia sẻ ghi chú này." },
        { status: 403 },
      ),
    };
  }

  return { supabase, user, note };
}

/**
 * POST /api/share
 * Chủ sở hữu chia sẻ ghi chú theo email + role (viewer/editor) và gửi email thông báo tùy chọn.
 */
export async function POST(request: NextRequest) {
  const rawBody = await request.json().catch(() => null);
  const parsed = shareInviteSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ?? "Thông tin chia sẻ không hợp lệ.",
      },
      { status: 400 },
    );
  }

  const { noteId, role } = parsed.data;
  const email = normalizeEmail(parsed.data.email);

  const ctx = await requireOwnedNote(noteId);
  if ("errorResponse" in ctx) return ctx.errorResponse;
  const { supabase, user, note } = ctx;

  if (note.deleted_at !== null) {
    return NextResponse.json(
      { error: "Không thể chia sẻ ghi chú đang nằm trong Thùng rác." },
      { status: 400 },
    );
  }

  if (user.email && normalizeEmail(user.email) === email) {
    return NextResponse.json(
      { error: "Bạn đã là chủ sở hữu của ghi chú này." },
      { status: 400 },
    );
  }

  // Tìm profile theo email nhưng không tiết lộ sự tồn tại của tài khoản (chống user enumeration)
  const { data: targetProfile } = await supabase
    .from("profiles")
    .select("id")
    .ilike("email", email)
    .maybeSingle();

  const { data: share, error: upsertError } = await supabase
    .from("note_shares")
    .upsert(
      {
        note_id: note.id,
        user_id: targetProfile?.id ?? null,
        invited_email: email,
        role,
      },
      { onConflict: "note_id,invited_email" },
    )
    .select("*")
    .single();

  if (upsertError || !share) {
    return NextResponse.json(
      { error: "Không thể lưu quyền chia sẻ. Vui lòng thử lại." },
      { status: 500 },
    );
  }

  const { data: inviterProfile } = await supabase
    .from("profiles")
    .select("display_name")
    .eq("id", user.id)
    .maybeSingle();

  const inviterName =
    inviterProfile?.display_name ||
    (user.user_metadata?.display_name as string | undefined) ||
    user.email ||
    "Thành viên QuietDesk";

  const emailStatus = await sendShareNotificationEmail({
    toEmail: email,
    noteId: note.id,
    noteTitle: note.title,
    role,
    inviterName,
    inviterEmail: user.email ?? undefined,
    appUrl: request.nextUrl.origin,
  });

  return NextResponse.json({
    ok: true,
    share,
    emailStatus,
  });
}

/**
 * DELETE /api/share
 * Chủ sở hữu hủy quyền chia sẻ theo shareId hoặc email.
 */
export async function DELETE(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const urlParams = request.nextUrl.searchParams;

  const candidate = body ?? {
    noteId: urlParams.get("noteId") ?? undefined,
    shareId: urlParams.get("shareId") ?? undefined,
    email: urlParams.get("email") ?? undefined,
  };

  const parsed = shareDeleteSchema.safeParse(candidate);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ??
          "Thiếu thông tin hủy chia sẻ hợp lệ.",
      },
      { status: 400 },
    );
  }

  const { noteId, shareId, email } = parsed.data;
  const ctx = await requireOwnedNote(noteId);
  if ("errorResponse" in ctx) return ctx.errorResponse;
  const { supabase, note } = ctx;

  let deleteQuery = supabase
    .from("note_shares")
    .delete()
    .eq("note_id", note.id);

  if (shareId) {
    deleteQuery = deleteQuery.eq("id", shareId);
  } else if (email) {
    deleteQuery = deleteQuery.eq("invited_email", normalizeEmail(email));
  }

  const { error: deleteError } = await deleteQuery;
  if (deleteError) {
    return NextResponse.json(
      { error: "Không thể xóa quyền chia sẻ. Vui lòng thử lại." },
      { status: 500 },
    );
  }

  return NextResponse.json({ ok: true });
}

/**
 * PATCH /api/share
 * Chủ sở hữu bật/tắt public_share_token và chọn quyền public_share_role (viewer/editor).
 */
export async function PATCH(request: NextRequest) {
  const rawBody = await request.json().catch(() => null);
  const parsed = publicLinkPatchSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ??
          "Cấu hình liên kết công khai không hợp lệ.",
      },
      { status: 400 },
    );
  }

  const { noteId, enabled, role, regenerate } = parsed.data;
  const ctx = await requireOwnedNote(noteId);
  if ("errorResponse" in ctx) return ctx.errorResponse;
  const { supabase, user, note } = ctx;

  if (enabled && note.deleted_at !== null) {
    return NextResponse.json(
      { error: "Không thể bật liên kết công khai cho ghi chú trong Thùng rác." },
      { status: 400 },
    );
  }

  const nextToken = enabled
    ? regenerate || !note.public_share_token
      ? generatePublicShareToken()
      : note.public_share_token
    : null;

  const nextRole = enabled
    ? role ?? note.public_share_role ?? "viewer"
    : null;

  const { error: updateError } = await supabase
    .from("notes")
    .update({
      public_share_token: nextToken,
      public_share_role: nextRole,
      updated_by: user.id,
    })
    .eq("id", note.id)
    .eq("user_id", user.id);

  if (updateError) {
    return NextResponse.json(
      { error: "Không thể cập nhật liên kết chia sẻ công khai." },
      { status: 500 },
    );
  }

  return NextResponse.json({
    ok: true,
    publicShareToken: nextToken,
    publicShareRole: nextRole,
    isNoteLocked: Boolean(note.password_hash),
  });
}
