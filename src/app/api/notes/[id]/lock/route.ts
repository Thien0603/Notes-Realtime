import type { SupabaseClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { isSupabaseConfigured } from "@/lib/env";
import {
  clearNoteUnlockCookie,
  hashNotePassword,
  NOTE_UNLOCK_COOKIE_NAME,
  setNoteUnlockCookie,
  verifyNotePassword,
} from "@/lib/security/note-lock";
import { isValidUuid } from "@/lib/security/sanitize";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database";

const setLockSchema = z.object({
  newPassword: z
    .string()
    .min(4, "Mật khẩu mới phải có ít nhất 4 ký tự.")
    .max(128, "Mật khẩu mới không được vượt quá 128 ký tự."),
  oldPassword: z.string().optional(),
});

const removeLockSchema = z.object({
  oldPassword: z.string().min(1, "Vui lòng nhập mật khẩu hiện tại để gỡ khóa."),
});

const unlockSchema = z.object({
  password: z.string().min(1, "Vui lòng nhập mật khẩu ghi chú."),
});

interface RouteContext {
  params: Promise<{ id: string }>;
}

async function getAuthenticatedNoteContext(noteId: string) {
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
        { error: "Bạn cần đăng nhập để thực hiện thao tác này." },
        { status: 401 },
      ),
    };
  }

  const { data: note, error: noteError } = await supabase
    .from("notes")
    .select("id, user_id, password_hash, deleted_at")
    .eq("id", noteId)
    .maybeSingle();

  if (noteError || !note) {
    return {
      errorResponse: NextResponse.json(
        { error: "Không tìm thấy ghi chú hoặc bạn không có quyền truy cập." },
        { status: 404 },
      ),
    };
  }

  return { supabase, user, note };
}

/**
 * POST /api/notes/[id]/lock
 * Chủ sở hữu đặt mật khẩu mới hoặc đổi mật khẩu (yêu cầu oldPassword nếu đang khóa).
 */
export async function POST(request: NextRequest, context: RouteContext) {
  const { id } = await context.params;
  const ctx = await getAuthenticatedNoteContext(id);
  if ("errorResponse" in ctx) return ctx.errorResponse;

  const { supabase, user, note } = ctx;
  if (note.user_id !== user.id) {
    return NextResponse.json(
      { error: "Chỉ chủ sở hữu mới có quyền đặt hoặc đổi mật khẩu ghi chú." },
      { status: 403 },
    );
  }

  const rawBody = await request.json().catch(() => null);
  const parsed = setLockSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ?? "Dữ liệu mật khẩu không hợp lệ.",
      },
      { status: 400 },
    );
  }

  const { newPassword, oldPassword } = parsed.data;

  if (note.password_hash) {
    if (!oldPassword) {
      return NextResponse.json(
        { error: "Vui lòng nhập mật khẩu hiện tại để đổi mật khẩu." },
        { status: 400 },
      );
    }
    const oldValid = await verifyNotePassword(oldPassword, note.password_hash);
    if (!oldValid) {
      return NextResponse.json(
        { error: "Mật khẩu hiện tại không chính xác." },
        { status: 403 },
      );
    }
  }

  const nextHash = await hashNotePassword(newPassword);
  const { error: updateError } = await supabase
    .from("notes")
    .update({
      password_hash: nextHash,
      updated_by: user.id,
    })
    .eq("id", note.id)
    .eq("user_id", user.id);

  if (updateError) {
    return NextResponse.json(
      { error: "Không thể cập nhật mật khẩu ghi chú. Vui lòng thử lại." },
      { status: 500 },
    );
  }

  const response = NextResponse.json({
    ok: true,
    isLocked: true,
    message: note.password_hash
      ? "Đã đổi mật khẩu ghi chú thành công."
      : "Đã bật khóa mật khẩu cho ghi chú.",
  });

  // Giữ phiên đang mở khóa cho chủ sở hữu vừa thao tác
  const existingCookie = request.cookies.get(NOTE_UNLOCK_COOKIE_NAME)?.value;
  setNoteUnlockCookie(response, note.id, user.id, existingCookie);

  return response;
}

/**
 * DELETE /api/notes/[id]/lock
 * Chủ sở hữu gỡ khóa ghi chú (yêu cầu oldPassword hợp lệ nếu đang khóa).
 */
export async function DELETE(request: NextRequest, context: RouteContext) {
  const { id } = await context.params;
  const ctx = await getAuthenticatedNoteContext(id);
  if ("errorResponse" in ctx) return ctx.errorResponse;

  const { supabase, user, note } = ctx;
  if (note.user_id !== user.id) {
    return NextResponse.json(
      { error: "Chỉ chủ sở hữu mới có quyền gỡ khóa ghi chú." },
      { status: 403 },
    );
  }

  if (!note.password_hash) {
    return NextResponse.json({
      ok: true,
      isLocked: false,
      message: "Ghi chú này hiện không đặt mật khẩu.",
    });
  }

  const rawBody = await request.json().catch(() => null);
  const parsed = removeLockSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ??
          "Vui lòng nhập mật khẩu hiện tại để gỡ khóa.",
      },
      { status: 400 },
    );
  }

  const isValid = await verifyNotePassword(
    parsed.data.oldPassword,
    note.password_hash,
  );
  if (!isValid) {
    return NextResponse.json(
      { error: "Mật khẩu hiện tại không chính xác." },
      { status: 403 },
    );
  }

  const { error: updateError } = await supabase
    .from("notes")
    .update({
      password_hash: null,
      updated_by: user.id,
    })
    .eq("id", note.id)
    .eq("user_id", user.id);

  if (updateError) {
    return NextResponse.json(
      { error: "Không thể gỡ khóa ghi chú. Vui lòng thử lại." },
      { status: 500 },
    );
  }

  const response = NextResponse.json({
    ok: true,
    isLocked: false,
    message: "Đã gỡ khóa mật khẩu cho ghi chú.",
  });

  const existingCookie = request.cookies.get(NOTE_UNLOCK_COOKIE_NAME)?.value;
  clearNoteUnlockCookie(response, note.id, user.id, existingCookie);

  return response;
}

/**
 * PUT /api/notes/[id]/lock
 * Chủ sở hữu hoặc người được chia sẻ hợp lệ nhập mật khẩu để mở khóa -> cấp HTTP-only cookie.
 */
export async function PUT(request: NextRequest, context: RouteContext) {
  const { id } = await context.params;
  const ctx = await getAuthenticatedNoteContext(id);
  if ("errorResponse" in ctx) return ctx.errorResponse;

  const { supabase, user, note } = ctx;
  const isOwner = note.user_id === user.id;

  // Fix lỗ hổng bảo mật v1: xác minh rõ quyền truy cập trước khi kiểm tra mật khẩu
  if (!isOwner) {
    if (note.deleted_at !== null) {
      return NextResponse.json(
        { error: "Ghi chú đã bị đưa vào Thùng rác." },
        { status: 403 },
      );
    }

    const { data: shareRow } = await supabase
      .from("note_shares")
      .select("id")
      .eq("note_id", note.id)
      .eq("user_id", user.id)
      .maybeSingle();

    if (!shareRow) {
      return NextResponse.json(
        { error: "Bạn không có quyền truy cập ghi chú này." },
        { status: 403 },
      );
    }
  }

  if (!note.password_hash) {
    return NextResponse.json({
      ok: true,
      unlocked: true,
      isLocked: false,
    });
  }

  const rawBody = await request.json().catch(() => null);
  const parsed = unlockSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ?? "Vui lòng nhập mật khẩu ghi chú.",
      },
      { status: 400 },
    );
  }

  const isValid = await verifyNotePassword(
    parsed.data.password,
    note.password_hash,
  );
  if (!isValid) {
    return NextResponse.json(
      { error: "Mật khẩu ghi chú không chính xác." },
      { status: 401 },
    );
  }

  const response = NextResponse.json({
    ok: true,
    unlocked: true,
    isLocked: true,
  });

  const existingCookie = request.cookies.get(NOTE_UNLOCK_COOKIE_NAME)?.value;
  setNoteUnlockCookie(response, note.id, user.id, existingCookie);

  return response;
}
