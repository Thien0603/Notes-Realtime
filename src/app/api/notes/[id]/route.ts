import type { SupabaseClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { decodeBytea, encodeByteaHex } from "@/lib/supabase/bytea";
import { isNoteUnlockedForRequest } from "@/lib/security/note-lock";
import { base64ToUint8Array, uint8ArrayToBase64 } from "@/lib/sync/snapshot";
import type { Database } from "@/types/database";
import type {
  Json,
  NoteRecord,
  NoteShareRecord,
  ShareRole,
  TagRecord,
} from "@/types/notes";

const uuidSchema = z.string().uuid();

const jsonSchema: z.ZodType<Json> = z.lazy(() =>
  z.union([
    z.string(),
    z.number(),
    z.boolean(),
    z.null(),
    z.array(jsonSchema),
    z.record(jsonSchema),
  ]),
);

const patchNoteSchema = z.object({
  title: z.string().trim().min(1).max(300).optional(),
  folderId: z.string().uuid().nullable().optional(),
  folder_id: z.string().uuid().nullable().optional(),
  pinnedAt: z.string().datetime().nullable().optional(),
  pinned_at: z.string().datetime().nullable().optional(),
  pinned: z.boolean().optional(),
  deletedAt: z.string().datetime().nullable().optional(),
  deleted_at: z.string().datetime().nullable().optional(),
  ydocBase64: z.string().nullable().optional(),
  contentJson: jsonSchema.optional(),
  content_json: jsonSchema.optional(),
  contentText: z.string().max(1_000_000).optional(),
  content_text: z.string().max(1_000_000).optional(),
  tagIds: z.array(z.string().uuid()).max(30).optional(),
  createVersion: z.boolean().optional(),
  summary: z.string().trim().max(300).nullable().optional(),
});

function omitPasswordHash<T extends { password_hash: string | null }>(
  row: T,
): Omit<T, "password_hash"> {
  const clone = { ...row };
  delete (clone as { password_hash?: string | null }).password_hash;
  return clone as Omit<T, "password_hash">;
}

/**
 * GET /api/notes/[id]
 * Lấy chi tiết ghi chú kèm ydocBase64 giải mã từ bytea, tags và quyền hạn.
 */
export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    if (!uuidSchema.safeParse(id).success) {
      return NextResponse.json(
        { error: "Mã ghi chú không hợp lệ." },
        { status: 400 },
      );
    }

    const supabase = (await createClient()) as unknown as SupabaseClient<Database>;
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Chưa đăng nhập." },
        { status: 401 },
      );
    }

    const { data: row, error: fetchError } = await supabase
      .from("notes")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (fetchError) {
      return NextResponse.json(
        { error: "Không thể truy vấn ghi chú." },
        { status: 500 },
      );
    }

    if (!row) {
      return NextResponse.json(
        { error: "Không tìm thấy ghi chú hoặc bạn không có quyền truy cập." },
        { status: 404 },
      );
    }

    const isLocked = Boolean(row.password_hash);
    if (isLocked) {
      const unlocked = await isNoteUnlockedForRequest(id, user.id);
      if (!unlocked) {
        return NextResponse.json(
          {
            error: "Ghi chú đang được khóa bằng mật khẩu.",
            code: "NOTE_LOCKED",
            is_locked: true,
            is_unlocked: false,
            note: {
              id: row.id,
              user_id: row.user_id,
              folder_id: row.folder_id,
              title: row.title,
              pinned_at: row.pinned_at,
              deleted_at: row.deleted_at,
              created_at: row.created_at,
              updated_at: row.updated_at,
              is_locked: true,
            },
          },
          { status: 423 },
        );
      }
    }

    const isOwner = row.user_id === user.id;
    let role: ShareRole | "owner" = isOwner ? "owner" : "viewer";

    const { data: shareRows } = await supabase
      .from("note_shares")
      .select("id, note_id, user_id, invited_email, role, created_at")
      .eq("note_id", id);

    const shares: NoteShareRecord[] = shareRows ?? [];
    if (!isOwner) {
      const myShare = shares.find((share) => share.user_id === user.id);
      role = myShare?.role ?? "viewer";
    }

    const canEdit =
      isOwner || (role === "editor" && row.deleted_at === null);

    const { data: noteTagLinks } = await supabase
      .from("note_tags")
      .select("tag_id")
      .eq("note_id", id);

    let tags: TagRecord[] = [];
    const tagIds = (noteTagLinks ?? []).map((link) => link.tag_id);
    if (tagIds.length > 0) {
      const { data: tagRows } = await supabase
        .from("tags")
        .select("id, user_id, name, color_token, created_at")
        .in("id", tagIds);
      tags = tagRows ?? [];
    }

    const ydocBytes = decodeBytea(row.ydoc_state);
    const ydocBase64 = ydocBytes ? uint8ArrayToBase64(ydocBytes) : null;

    const rest = omitPasswordHash(row);
    const noteRecord: NoteRecord = {
      ...rest,
      is_locked: isLocked,
      tags,
      shares,
    };

    return NextResponse.json({
      note: noteRecord,
      ydocBase64,
      role,
      canEdit,
      isUnlocked: isLocked ? true : undefined,
    });
  } catch {
    return NextResponse.json(
      { error: "Lỗi máy chủ khi tải ghi chú." },
      { status: 500 },
    );
  }
}

/**
 * PATCH /api/notes/[id]
 * Cập nhật ghi chú / lưu snapshot Yjs CRDT và tùy chọn tạo phiên bản lịch sử (note_versions).
 */
export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    if (!uuidSchema.safeParse(id).success) {
      return NextResponse.json(
        { error: "Mã ghi chú không hợp lệ." },
        { status: 400 },
      );
    }

    const supabase = (await createClient()) as unknown as SupabaseClient<Database>;
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Chưa đăng nhập." },
        { status: 401 },
      );
    }

    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Nội dung JSON không hợp lệ." },
        { status: 400 },
      );
    }

    const parsed = patchNoteSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Dữ liệu cập nhật ghi chú không hợp lệ.",
          details: parsed.error.flatten(),
        },
        { status: 400 },
      );
    }

    const body = parsed.data;

    const { data: existing, error: fetchError } = await supabase
      .from("notes")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (fetchError) {
      return NextResponse.json(
        { error: "Không thể truy vấn ghi chú." },
        { status: 500 },
      );
    }

    if (!existing) {
      return NextResponse.json(
        { error: "Không tìm thấy ghi chú hoặc bạn không có quyền truy cập." },
        { status: 404 },
      );
    }

    const isOwner = existing.user_id === user.id;
    let canEdit = isOwner;

    if (!isOwner && existing.deleted_at === null) {
      const { data: myShare } = await supabase
        .from("note_shares")
        .select("role")
        .eq("note_id", id)
        .eq("user_id", user.id)
        .maybeSingle();

      canEdit = myShare?.role === "editor";
    }

    if (!canEdit) {
      return NextResponse.json(
        { error: "Bạn chỉ có quyền xem ghi chú này." },
        { status: 403 },
      );
    }

    const touchesProtectedContent =
      body.title !== undefined ||
      body.ydocBase64 !== undefined ||
      body.contentJson !== undefined ||
      body.content_json !== undefined ||
      body.contentText !== undefined ||
      body.content_text !== undefined ||
      body.createVersion === true;

    if (existing.password_hash && touchesProtectedContent) {
      const unlocked = await isNoteUnlockedForRequest(id, user.id);
      if (!unlocked) {
        return NextResponse.json(
          {
            error: "Cần mở khóa mật khẩu trước khi chỉnh sửa nội dung ghi chú.",
            code: "NOTE_LOCKED",
            is_locked: true,
          },
          { status: 423 },
        );
      }
    }

    const updatePayload: Database["public"]["Tables"]["notes"]["Update"] = {
      updated_by: user.id,
    };

    if (body.title !== undefined) {
      updatePayload.title = body.title;
    }

    if (body.folderId !== undefined) {
      updatePayload.folder_id = body.folderId;
    } else if (body.folder_id !== undefined) {
      updatePayload.folder_id = body.folder_id;
    }

    if (body.pinnedAt !== undefined) {
      updatePayload.pinned_at = body.pinnedAt;
    } else if (body.pinned_at !== undefined) {
      updatePayload.pinned_at = body.pinned_at;
    } else if (body.pinned !== undefined) {
      updatePayload.pinned_at = body.pinned ? new Date().toISOString() : null;
    }

    if (body.deletedAt !== undefined) {
      updatePayload.deleted_at = body.deletedAt;
    } else if (body.deleted_at !== undefined) {
      updatePayload.deleted_at = body.deleted_at;
    }

    if (body.contentJson !== undefined) {
      updatePayload.content_json = body.contentJson;
    } else if (body.content_json !== undefined) {
      updatePayload.content_json = body.content_json;
    }

    if (body.contentText !== undefined) {
      updatePayload.content_text = body.contentText;
    } else if (body.content_text !== undefined) {
      updatePayload.content_text = body.content_text;
    }

    if (body.ydocBase64 !== undefined) {
      if (body.ydocBase64 === null || body.ydocBase64 === "") {
        updatePayload.ydoc_state = null;
      } else {
        try {
          const bytes = base64ToUint8Array(body.ydocBase64);
          updatePayload.ydoc_state = encodeByteaHex(bytes);
        } catch {
          return NextResponse.json(
            { error: "Dữ liệu ydocBase64 không hợp lệ." },
            { status: 400 },
          );
        }
      }
    }

    const { data: updated, error: updateError } = await supabase
      .from("notes")
      .update(updatePayload)
      .eq("id", id)
      .select("*")
      .single();

    if (updateError || !updated) {
      return NextResponse.json(
        { error: "Không thể cập nhật ghi chú." },
        { status: 500 },
      );
    }

    if (body.tagIds !== undefined && isOwner) {
      await supabase.from("note_tags").delete().eq("note_id", id);
      const uniqueTagIds = Array.from(new Set(body.tagIds));
      if (uniqueTagIds.length > 0) {
        await supabase.from("note_tags").insert(
          uniqueTagIds.map((tagId) => ({
            note_id: id,
            tag_id: tagId,
          })),
        );
      }
    }

    let createdVersion = null;
    if (body.createVersion) {
      const { data: versionRow, error: versionError } = await supabase
        .from("note_versions")
        .insert({
          note_id: id,
          snapshot_ydoc: updated.ydoc_state,
          content_json: updated.content_json,
          title: updated.title,
          summary: body.summary ?? null,
          created_by: user.id,
        })
        .select("*")
        .single();

      if (!versionError && versionRow) {
        createdVersion = versionRow;
      }
    }

    const decodedYdoc = decodeBytea(updated.ydoc_state);
    const ydocBase64 = decodedYdoc ? uint8ArrayToBase64(decodedYdoc) : null;
    const rest = omitPasswordHash(updated);

    const noteRecord: NoteRecord = {
      ...rest,
      is_locked: Boolean(updated.password_hash),
    };

    return NextResponse.json({
      note: noteRecord,
      ydocBase64,
      version: createdVersion,
    });
  } catch {
    return NextResponse.json(
      { error: "Lỗi máy chủ khi lưu ghi chú." },
      { status: 500 },
    );
  }
}

/**
 * DELETE /api/notes/[id]
 * Mặc định thực hiện Soft Delete (gán deleted_at = now()).
 * Nếu có ?permanent=true sẽ xóa vĩnh viễn khỏi database (chỉ chủ sở hữu).
 */
export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    if (!uuidSchema.safeParse(id).success) {
      return NextResponse.json(
        { error: "Mã ghi chú không hợp lệ." },
        { status: 400 },
      );
    }

    const supabase = (await createClient()) as unknown as SupabaseClient<Database>;
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Chưa đăng nhập." },
        { status: 401 },
      );
    }

    const permanent = request.nextUrl.searchParams.get("permanent") === "true";

    const { data: existing, error: fetchError } = await supabase
      .from("notes")
      .select("id, user_id, deleted_at")
      .eq("id", id)
      .maybeSingle();

    if (fetchError) {
      return NextResponse.json(
        { error: "Không thể kiểm tra ghi chú." },
        { status: 500 },
      );
    }

    if (!existing) {
      return NextResponse.json(
        { error: "Không tìm thấy ghi chú." },
        { status: 404 },
      );
    }

    if (existing.user_id !== user.id) {
      return NextResponse.json(
        { error: "Chỉ chủ sở hữu mới có quyền xóa ghi chú này." },
        { status: 403 },
      );
    }

    if (permanent) {
      const { error: deleteError } = await supabase
        .from("notes")
        .delete()
        .eq("id", id)
        .eq("user_id", user.id);

      if (deleteError) {
        return NextResponse.json(
          { error: "Không thể xóa vĩnh viễn ghi chú." },
          { status: 500 },
        );
      }

      return NextResponse.json({
        deleted: true,
        permanent: true,
        id,
      });
    }

    const deletedAt = new Date().toISOString();
    const { error: softDeleteError } = await supabase
      .from("notes")
      .update({
        deleted_at: deletedAt,
        pinned_at: null,
        updated_by: user.id,
      })
      .eq("id", id)
      .eq("user_id", user.id);

    if (softDeleteError) {
      return NextResponse.json(
        { error: "Không thể chuyển ghi chú vào Thùng rác." },
        { status: 500 },
      );
    }

    return NextResponse.json({
      deleted: true,
      permanent: false,
      id,
      deletedAt,
    });
  } catch {
    return NextResponse.json(
      { error: "Lỗi máy chủ khi xóa ghi chú." },
      { status: 500 },
    );
  }
}
