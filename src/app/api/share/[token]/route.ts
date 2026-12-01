import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { isSupabaseConfigured } from "@/lib/env";
import { sanitizePlainText } from "@/lib/security/sanitize";
import { createAdminClient } from "@/lib/supabase/server";
import type { Json } from "@/types/database";

const TOKEN_REGEX = /^[A-Za-z0-9_-]{16,128}$/;

const publicNotePatchSchema = z.object({
  title: z.string().max(200, "Tiêu đề tối đa 200 ký tự.").optional(),
  content_json: z
    .object({
      type: z.literal("doc"),
      content: z.array(z.record(z.unknown())).optional(),
    })
    .passthrough()
    .optional(),
  content_text: z.string().max(200_000).optional(),
});

interface RouteContext {
  params: Promise<{ token: string }>;
}

function checkPublicShareInfra() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Hệ thống chưa cấu hình Supabase." },
      { status: 503 },
    );
  }

  if (!process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) {
    return NextResponse.json(
      {
        error:
          "Tính năng liên kết chia sẻ công khai yêu cầu cấu hình SUPABASE_SERVICE_ROLE_KEY trên máy chủ.",
      },
      { status: 503 },
    );
  }

  return null;
}

async function findSharedNoteByToken(token: string) {
  const admin = createAdminClient();
  const { data: note, error } = await admin
    .from("notes")
    .select(
      "id, user_id, title, content_json, content_text, deleted_at, password_hash, public_share_token, public_share_role, created_at, updated_at",
    )
    .eq("public_share_token", token)
    .maybeSingle();

  if (error || !note || note.deleted_at !== null) {
    return {
      errorResponse: NextResponse.json(
        { error: "Liên kết chia sẻ không tồn tại hoặc ghi chú đã bị xóa." },
        { status: 404 },
      ),
    };
  }

  if (note.password_hash) {
    return {
      errorResponse: NextResponse.json(
        {
          error:
            "Ghi chú này đang được bảo vệ bằng mật khẩu nên không thể mở qua liên kết công khai.",
        },
        { status: 423 },
      ),
    };
  }

  return { admin, note };
}

/**
 * GET /api/share/[token]
 * Lấy nội dung ghi chú qua public_share_token (chỉ khi chưa vào thùng rác và không khóa mật khẩu).
 */
export async function GET(_request: NextRequest, context: RouteContext) {
  const infraError = checkPublicShareInfra();
  if (infraError) return infraError;

  const { token } = await context.params;
  if (!TOKEN_REGEX.test(token)) {
    return NextResponse.json(
      { error: "Liên kết chia sẻ không hợp lệ." },
      { status: 400 },
    );
  }

  const found = await findSharedNoteByToken(token);
  if ("errorResponse" in found) return found.errorResponse;

  const { admin, note } = found;
  const { data: author } = await admin
    .from("profiles")
    .select("display_name")
    .eq("id", note.user_id)
    .maybeSingle();

  return NextResponse.json({
    ok: true,
    note: {
      id: note.id,
      title: note.title,
      content_json: note.content_json,
      content_text: note.content_text,
      public_share_role: note.public_share_role ?? "viewer",
      created_at: note.created_at,
      updated_at: note.updated_at,
      authorDisplayName: author?.display_name ?? "Thành viên QuietDesk",
    },
  });
}

/**
 * PATCH /api/share/[token]
 * Cho phép lưu nội dung ghi chú qua link công khai nếu public_share_role === 'editor'.
 */
export async function PATCH(request: NextRequest, context: RouteContext) {
  const infraError = checkPublicShareInfra();
  if (infraError) return infraError;

  const { token } = await context.params;
  if (!TOKEN_REGEX.test(token)) {
    return NextResponse.json(
      { error: "Liên kết chia sẻ không hợp lệ." },
      { status: 400 },
    );
  }

  const found = await findSharedNoteByToken(token);
  if ("errorResponse" in found) return found.errorResponse;

  const { admin, note } = found;
  if (note.public_share_role !== "editor") {
    return NextResponse.json(
      { error: "Liên kết chia sẻ này chỉ cho phép xem, không có quyền chỉnh sửa." },
      { status: 403 },
    );
  }

  const rawBody = await request.json().catch(() => null);
  const parsed = publicNotePatchSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ?? "Nội dung cập nhật không hợp lệ.",
      },
      { status: 400 },
    );
  }

  const updatePayload: {
    title?: string;
    content_json?: Json;
    content_text?: string;
  } = {};

  if (parsed.data.title !== undefined) {
    updatePayload.title =
      sanitizePlainText(parsed.data.title, 200) || "Ghi chú chưa có tên";
  }
  if (parsed.data.content_json !== undefined) {
    updatePayload.content_json = parsed.data.content_json as Json;
  }
  if (parsed.data.content_text !== undefined) {
    updatePayload.content_text = sanitizePlainText(
      parsed.data.content_text,
      200_000,
    );
  }

  if (Object.keys(updatePayload).length === 0) {
    return NextResponse.json(
      { error: "Không có trường dữ liệu nào cần cập nhật." },
      { status: 400 },
    );
  }

  const { data: updated, error: updateError } = await admin
    .from("notes")
    .update(updatePayload)
    .eq("id", note.id)
    .eq("public_share_token", token)
    .is("deleted_at", null)
    .is("password_hash", null)
    .select("id, title, content_json, content_text, updated_at")
    .single();

  if (updateError || !updated) {
    return NextResponse.json(
      { error: "Không thể lưu thay đổi cho ghi chú chia sẻ." },
      { status: 500 },
    );
  }

  return NextResponse.json({
    ok: true,
    note: updated,
  });
}
