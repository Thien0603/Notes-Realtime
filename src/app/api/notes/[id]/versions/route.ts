import type { SupabaseClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { decodeBytea, encodeByteaHex } from "@/lib/supabase/bytea";
import { isNoteUnlockedForRequest } from "@/lib/security/note-lock";
import { base64ToUint8Array, uint8ArrayToBase64 } from "@/lib/sync/snapshot";
import type { Database } from "@/types/database";
import type { Json, NoteRecord } from "@/types/notes";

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

const postVersionSchema = z.object({
  versionId: z.string().uuid().optional(),
  title: z.string().trim().min(1).max(300).optional(),
  ydocBase64: z.string().nullable().optional(),
  contentJson: jsonSchema.optional(),
  summary: z.string().trim().max(300).nullable().optional(),
});

function extractPlainTextFromJson(node: Json): string {
  if (!node || typeof node !== "object" || Array.isArray(node)) {
    return "";
  }

  const record = node as Record<string, Json | undefined>;
  if (record.type === "text" && typeof record.text === "string") {
    return record.text;
  }

  const children = record.content;
  if (!Array.isArray(children) || children.length === 0) {
    return "";
  }

  const parts = children.map((child) => extractPlainTextFromJson(child)).filter(Boolean);
  const blockTypes = new Set([
    "doc",
    "paragraph",
    "heading",
    "blockquote",
    "codeBlock",
    "listItem",
    "taskItem",
    "tableRow",
  ]);
  const separator =
    typeof record.type === "string" && blockTypes.has(record.type) ? "\n" : " ";
  return parts.join(separator);
}

/**
 * GET /api/notes/[id]/versions
 * Trả về danh sách phiên bản lịch sử của ghi chú kèm ydocBase64.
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

    const { data: note, error: noteError } = await supabase
      .from("notes")
      .select("id, password_hash")
      .eq("id", id)
      .maybeSingle();

    if (noteError) {
      return NextResponse.json(
        { error: "Không thể kiểm tra ghi chú." },
        { status: 500 },
      );
    }

    if (!note) {
      return NextResponse.json(
        { error: "Không tìm thấy ghi chú hoặc bạn không có quyền truy cập." },
        { status: 404 },
      );
    }

    if (note.password_hash) {
      const unlocked = await isNoteUnlockedForRequest(id, user.id);
      if (!unlocked) {
        return NextResponse.json(
          {
            error: "Cần mở khóa mật khẩu để xem lịch sử phiên bản.",
            code: "NOTE_LOCKED",
          },
          { status: 423 },
        );
      }
    }

    const { data: versionRows, error: versionsError } = await supabase
      .from("note_versions")
      .select("*")
      .eq("note_id", id)
      .order("created_at", { ascending: false })
      .limit(50);

    if (versionsError) {
      return NextResponse.json(
        { error: "Không thể tải lịch sử phiên bản." },
        { status: 500 },
      );
    }

    const rows = versionRows ?? [];
    const creatorIds = Array.from(
      new Set(
        rows
          .map((row) => row.created_by)
          .filter((creatorId): creatorId is string => Boolean(creatorId)),
      ),
    );

    const creatorMap = new Map<
      string,
      { display_name: string; avatar_url: string | null }
    >();
    if (creatorIds.length > 0) {
      const { data: profiles } = await supabase
        .from("profiles")
        .select("id, display_name, avatar_url")
        .in("id", creatorIds);

      for (const profile of profiles ?? []) {
        creatorMap.set(profile.id, {
          display_name: profile.display_name,
          avatar_url: profile.avatar_url,
        });
      }
    }

    const versions = rows.map((row) => {
      const decoded = decodeBytea(row.snapshot_ydoc);
      const ydocBase64 = decoded ? uint8ArrayToBase64(decoded) : null;
      const creator = row.created_by ? creatorMap.get(row.created_by) : null;

      return {
        id: row.id,
        note_id: row.note_id,
        title: row.title,
        content_json: row.content_json,
        summary: row.summary,
        created_by: row.created_by,
        created_by_profile: creator ?? null,
        created_at: row.created_at,
        ydocBase64,
      };
    });

    return NextResponse.json({
      versions,
      total: versions.length,
    });
  } catch {
    return NextResponse.json(
      { error: "Lỗi máy chủ khi tải lịch sử phiên bản." },
      { status: 500 },
    );
  }
}

/**
 * POST /api/notes/[id]/versions
 * - Nếu truyền `versionId`: Khôi phục ghi chú về phiên bản đó và trả về `ydocBase64` mới.
 * - Nếu không truyền `versionId`: Tạo bản lưu snapshot thủ công trong `note_versions`.
 */
export async function POST(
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

    let rawBody: unknown = {};
    try {
      rawBody = await request.json();
    } catch {
      rawBody = {};
    }

    const parsed = postVersionSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Dữ liệu phiên bản không hợp lệ.",
          details: parsed.error.flatten(),
        },
        { status: 400 },
      );
    }

    const body = parsed.data;

    const { data: note, error: noteError } = await supabase
      .from("notes")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (noteError) {
      return NextResponse.json(
        { error: "Không thể truy vấn ghi chú." },
        { status: 500 },
      );
    }

    if (!note) {
      return NextResponse.json(
        { error: "Không tìm thấy ghi chú hoặc bạn không có quyền truy cập." },
        { status: 404 },
      );
    }

    const isOwner = note.user_id === user.id;
    let canEdit = isOwner;

    if (!isOwner && note.deleted_at === null) {
      const { data: share } = await supabase
        .from("note_shares")
        .select("role")
        .eq("note_id", id)
        .eq("user_id", user.id)
        .maybeSingle();

      canEdit = share?.role === "editor";
    }

    if (!canEdit) {
      return NextResponse.json(
        { error: "Bạn không có quyền chỉnh sửa hoặc khôi phục ghi chú này." },
        { status: 403 },
      );
    }

    if (note.password_hash) {
      const unlocked = await isNoteUnlockedForRequest(id, user.id);
      if (!unlocked) {
        return NextResponse.json(
          {
            error: "Cần mở khóa mật khẩu trước khi thao tác phiên bản ghi chú.",
            code: "NOTE_LOCKED",
          },
          { status: 423 },
        );
      }
    }

    // Luồng 1: Khôi phục từ versionId
    if (body.versionId) {
      const { data: targetVersion, error: targetError } = await supabase
        .from("note_versions")
        .select("*")
        .eq("id", body.versionId)
        .eq("note_id", id)
        .maybeSingle();

      if (targetError) {
        return NextResponse.json(
          { error: "Không thể truy vấn phiên bản cần khôi phục." },
          { status: 500 },
        );
      }

      if (!targetVersion) {
        return NextResponse.json(
          { error: "Không tìm thấy phiên bản cần khôi phục." },
          { status: 404 },
        );
      }

      const restoredText = extractPlainTextFromJson(targetVersion.content_json);

      const { data: updatedNote, error: restoreError } = await supabase
        .from("notes")
        .update({
          title: targetVersion.title,
          content_json: targetVersion.content_json,
          content_text: restoredText,
          ydoc_state: targetVersion.snapshot_ydoc,
          updated_by: user.id,
        })
        .eq("id", id)
        .select("*")
        .single();

      if (restoreError || !updatedNote) {
        return NextResponse.json(
          { error: "Không thể khôi phục ghi chú về phiên bản đã chọn." },
          { status: 500 },
        );
      }

      // Ghi nhận thêm mốc lịch sử khôi phục
      await supabase.from("note_versions").insert({
        note_id: id,
        snapshot_ydoc: targetVersion.snapshot_ydoc,
        content_json: targetVersion.content_json,
        title: targetVersion.title,
        summary: body.summary ?? "Khôi phục từ phiên bản trước",
        created_by: user.id,
      });

      const decoded = decodeBytea(updatedNote.ydoc_state);
      const ydocBase64 = decoded ? uint8ArrayToBase64(decoded) : null;
      const clone = { ...updatedNote };
      delete (clone as { password_hash?: string | null }).password_hash;
      const rest = clone as Omit<typeof updatedNote, "password_hash">;
      const noteRecord: NoteRecord = {
        ...rest,
        is_locked: Boolean(updatedNote.password_hash),
      };

      return NextResponse.json({
        restored: true,
        restoredFromVersionId: targetVersion.id,
        note: noteRecord,
        ydocBase64,
      });
    }

    // Luồng 2: Tạo snapshot thủ công
    let snapshotHex = note.ydoc_state;
    if (body.ydocBase64 !== undefined) {
      if (body.ydocBase64 === null || body.ydocBase64 === "") {
        snapshotHex = null;
      } else {
        try {
          const bytes = base64ToUint8Array(body.ydocBase64);
          snapshotHex = encodeByteaHex(bytes);
        } catch {
          return NextResponse.json(
            { error: "Dữ liệu ydocBase64 không hợp lệ." },
            { status: 400 },
          );
        }
      }
    }

    const { data: createdVersion, error: createError } = await supabase
      .from("note_versions")
      .insert({
        note_id: id,
        snapshot_ydoc: snapshotHex,
        content_json: body.contentJson ?? note.content_json,
        title: body.title ?? note.title,
        summary: body.summary ?? "Lưu phiên bản thủ công",
        created_by: user.id,
      })
      .select("*")
      .single();

    if (createError || !createdVersion) {
      return NextResponse.json(
        { error: "Không thể tạo phiên bản ghi chú." },
        { status: 500 },
      );
    }

    const decoded = decodeBytea(createdVersion.snapshot_ydoc);
    const ydocBase64 = decoded ? uint8ArrayToBase64(decoded) : null;

    return NextResponse.json(
      {
        version: {
          id: createdVersion.id,
          note_id: createdVersion.note_id,
          title: createdVersion.title,
          content_json: createdVersion.content_json,
          summary: createdVersion.summary,
          created_by: createdVersion.created_by,
          created_at: createdVersion.created_at,
          ydocBase64,
        },
      },
      { status: 201 },
    );
  } catch {
    return NextResponse.json(
      { error: "Lỗi máy chủ khi xử lý phiên bản ghi chú." },
      { status: 500 },
    );
  }
}
