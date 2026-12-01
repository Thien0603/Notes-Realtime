import type { SupabaseClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { encodeByteaHex } from "@/lib/supabase/bytea";
import { base64ToUint8Array } from "@/lib/sync/snapshot";
import type { Database } from "@/types/database";
import type {
  Json,
  NoteRecord,
  NoteRow,
  TagRecord,
} from "@/types/notes";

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

const createNoteSchema = z.object({
  title: z.string().trim().min(1).max(300).optional(),
  folderId: z.string().uuid().nullable().optional(),
  folder_id: z.string().uuid().nullable().optional(),
  ydocBase64: z.string().nullable().optional(),
  contentJson: jsonSchema.optional(),
  content_json: jsonSchema.optional(),
  contentText: z.string().max(500_000).optional(),
  content_text: z.string().max(500_000).optional(),
  tagIds: z.array(z.string().uuid()).max(30).optional(),
  pinned: z.boolean().optional(),
});

const DEFAULT_CONTENT_JSON: Json = {
  type: "doc",
  content: [{ type: "paragraph" }],
};

function omitPasswordHash<T extends { password_hash: string | null }>(
  row: T,
): Omit<T, "password_hash"> {
  const clone = { ...row };
  delete (clone as { password_hash?: string | null }).password_hash;
  return clone as Omit<T, "password_hash">;
}

function mapNoteRowToListRecord(
  row: Omit<NoteRow, "ydoc_state">,
  tags: TagRecord[],
): NoteRecord {
  const isLocked = Boolean(row.password_hash);
  const rest = omitPasswordHash(row);

  return {
    ...rest,
    ydoc_state: null,
    content_json: isLocked ? { type: "doc", content: [] } : rest.content_json,
    content_text: isLocked ? "" : rest.content_text,
    is_locked: isLocked,
    tags,
  };
}

/**
 * GET /api/notes
 * Trả về danh sách ghi chú người dùng có quyền truy cập.
 * Hỗ trợ query params: folderId, tagId, trash, pinned, shared, limit.
 */
export async function GET(request: NextRequest) {
  try {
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

    const { searchParams } = request.nextUrl;
    const folderIdParam = searchParams.get("folderId");
    const tagIdParam = searchParams.get("tagId");
    const trashParam = searchParams.get("trash");
    const pinnedParam = searchParams.get("pinned");
    const sharedParam = searchParams.get("shared");
    const rawLimit = Number.parseInt(searchParams.get("limit") ?? "100", 10);
    const limit = Number.isFinite(rawLimit)
      ? Math.min(Math.max(rawLimit, 1), 200)
      : 100;

    const showTrash = trashParam === "true" || trashParam === "1";

    let filteredNoteIdsByTag: string[] | null = null;
    if (tagIdParam) {
      if (!z.string().uuid().safeParse(tagIdParam).success) {
        return NextResponse.json(
          { error: "Mã thẻ (tagId) không hợp lệ." },
          { status: 400 },
        );
      }

      const { data: tagLinks, error: tagLinkError } = await supabase
        .from("note_tags")
        .select("note_id")
        .eq("tag_id", tagIdParam);

      if (tagLinkError) {
        return NextResponse.json(
          { error: "Không thể lọc ghi chú theo thẻ." },
          { status: 500 },
        );
      }

      filteredNoteIdsByTag = (tagLinks ?? []).map((item) => item.note_id);
      if (filteredNoteIdsByTag.length === 0) {
        return NextResponse.json({ notes: [], total: 0 });
      }
    }

    let query = supabase
      .from("notes")
      .select(
        "id, user_id, folder_id, title, content_json, content_text, pinned_at, deleted_at, password_hash, public_share_token, public_share_role, updated_by, created_at, updated_at",
      );

    if (showTrash) {
      query = query.not("deleted_at", "is", null).eq("user_id", user.id);
    } else {
      query = query.is("deleted_at", null);
    }

    if (folderIdParam) {
      if (folderIdParam === "null" || folderIdParam === "unfiled") {
        query = query.is("folder_id", null);
      } else {
        if (!z.string().uuid().safeParse(folderIdParam).success) {
          return NextResponse.json(
            { error: "Mã thư mục (folderId) không hợp lệ." },
            { status: 400 },
          );
        }
        query = query.eq("folder_id", folderIdParam);
      }
    }

    if (pinnedParam === "true" || pinnedParam === "1") {
      query = query.not("pinned_at", "is", null);
    }

    if (sharedParam === "true" || sharedParam === "1") {
      query = query.neq("user_id", user.id);
    }

    if (filteredNoteIdsByTag !== null) {
      query = query.in("id", filteredNoteIdsByTag);
    }

    const { data: rows, error: notesError } = await query
      .order("pinned_at", { ascending: false, nullsFirst: false })
      .order("updated_at", { ascending: false })
      .limit(limit);

    if (notesError) {
      return NextResponse.json(
        { error: "Không thể tải danh sách ghi chú." },
        { status: 500 },
      );
    }

    const noteRows = rows ?? [];
    const noteIds = noteRows.map((row) => row.id);
    const tagsByNoteId = new Map<string, TagRecord[]>();

    if (noteIds.length > 0) {
      const { data: noteTagRows } = await supabase
        .from("note_tags")
        .select("note_id, tag_id")
        .in("note_id", noteIds);

      const tagIds = Array.from(
        new Set((noteTagRows ?? []).map((link) => link.tag_id)),
      );

      if (tagIds.length > 0) {
        const { data: tagRows } = await supabase
          .from("tags")
          .select("id, user_id, name, color_token, created_at")
          .in("id", tagIds);

        const tagMap = new Map<string, TagRecord>();
        for (const tag of tagRows ?? []) {
          tagMap.set(tag.id, tag);
        }

        for (const link of noteTagRows ?? []) {
          const tag = tagMap.get(link.tag_id);
          if (!tag) continue;
          const existing = tagsByNoteId.get(link.note_id) ?? [];
          existing.push(tag);
          tagsByNoteId.set(link.note_id, existing);
        }
      }
    }

    const notes: NoteRecord[] = noteRows.map((row) =>
      mapNoteRowToListRecord(row, tagsByNoteId.get(row.id) ?? []),
    );

    return NextResponse.json({
      notes,
      total: notes.length,
    });
  } catch {
    return NextResponse.json(
      { error: "Lỗi máy chủ khi tải danh sách ghi chú." },
      { status: 500 },
    );
  }
}

/**
 * POST /api/notes
 * Tạo ghi chú mới (hỗ trợ khởi tạo ydoc_state từ ydocBase64 nếu có).
 */
export async function POST(request: NextRequest) {
  try {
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

    const parsed = createNoteSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Dữ liệu tạo ghi chú không hợp lệ.",
          details: parsed.error.flatten(),
        },
        { status: 400 },
      );
    }

    const body = parsed.data;
    const folderId = body.folderId ?? body.folder_id ?? null;
    const contentJson =
      body.contentJson ?? body.content_json ?? DEFAULT_CONTENT_JSON;
    const contentText = body.contentText ?? body.content_text ?? "";
    const ydocBase64 = body.ydocBase64 ?? null;

    let ydocStateHex: string | null = null;
    if (ydocBase64) {
      try {
        const bytes = base64ToUint8Array(ydocBase64);
        if (bytes.byteLength > 0) {
          ydocStateHex = encodeByteaHex(bytes);
        }
      } catch {
        return NextResponse.json(
          { error: "Dữ liệu ydocBase64 không hợp lệ." },
          { status: 400 },
        );
      }
    }

    const { data: created, error: insertError } = await supabase
      .from("notes")
      .insert({
        user_id: user.id,
        folder_id: folderId,
        title: body.title ?? "Ghi chú chưa có tên",
        ydoc_state: ydocStateHex,
        content_json: contentJson,
        content_text: contentText,
        pinned_at: body.pinned ? new Date().toISOString() : null,
        updated_by: user.id,
      })
      .select("*")
      .single();

    if (insertError || !created) {
      return NextResponse.json(
        { error: "Không thể tạo ghi chú mới." },
        { status: 500 },
      );
    }

    if (body.tagIds && body.tagIds.length > 0) {
      const uniqueTagIds = Array.from(new Set(body.tagIds));
      await supabase.from("note_tags").insert(
        uniqueTagIds.map((tagId) => ({
          note_id: created.id,
          tag_id: tagId,
        })),
      );
    }

    const rest = omitPasswordHash(created);
    const noteRecord: NoteRecord = {
      ...rest,
      is_locked: Boolean(created.password_hash),
      tags: [],
    };

    return NextResponse.json(
      {
        note: noteRecord,
        ydocBase64,
      },
      { status: 201 },
    );
  } catch {
    return NextResponse.json(
      { error: "Lỗi máy chủ khi tạo ghi chú." },
      { status: 500 },
    );
  }
}
