import type { SupabaseClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database";
import type { NoteRecord, NoteRow } from "@/types/notes";

function sanitizePostgrestPattern(input: string): string {
  return input.replace(/[%_,()\\]/g, " ").trim();
}

function mapSearchRow(row: NoteRow): NoteRecord {
  const isLocked = Boolean(row.password_hash);
  const clone = { ...row };
  delete (clone as { password_hash?: string | null }).password_hash;
  const rest = clone as Omit<NoteRow, "password_hash">;

  return {
    ...rest,
    ydoc_state: null,
    content_json: isLocked ? { type: "doc", content: [] } : rest.content_json,
    content_text: isLocked ? "" : rest.content_text,
    is_locked: isLocked,
  };
}

/**
 * GET /api/search?q=...
 * Tìm kiếm ghi chú tiếng Việt (hỗ trợ không dấu unaccent qua RPC search_notes)
 * kèm cơ chế fallback query an toàn nếu RPC gặp lỗi.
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
    const query = (searchParams.get("q") ?? "").trim();
    const rawLimit = Number.parseInt(searchParams.get("limit") ?? "30", 10);
    const limit = Number.isFinite(rawLimit)
      ? Math.min(Math.max(rawLimit, 1), 50)
      : 30;

    let usedFallback = false;
    let rows: NoteRow[] = [];

    const { data: rpcRows, error: rpcError } = await supabase.rpc(
      "search_notes",
      { p_query: query },
    );

    if (!rpcError && Array.isArray(rpcRows)) {
      rows = rpcRows.slice(0, limit);
    } else {
      usedFallback = true;
      let fallbackQuery = supabase
        .from("notes")
        .select("*")
        .is("deleted_at", null);

      const safePattern = sanitizePostgrestPattern(query);
      if (safePattern.length > 0) {
        fallbackQuery = fallbackQuery.or(
          `title.ilike.%${safePattern}%,content_text.ilike.%${safePattern}%`,
        );
      }

      const { data: fallbackRows, error: fallbackError } = await fallbackQuery
        .order("pinned_at", { ascending: false, nullsFirst: false })
        .order("updated_at", { ascending: false })
        .limit(limit);

      if (fallbackError) {
        return NextResponse.json(
          { error: "Không thể thực hiện tìm kiếm ghi chú." },
          { status: 500 },
        );
      }

      rows = fallbackRows ?? [];
    }

    const notes: NoteRecord[] = rows.map(mapSearchRow);

    return NextResponse.json({
      notes,
      query,
      total: notes.length,
      usedFallback,
    });
  } catch {
    return NextResponse.json(
      { error: "Lỗi máy chủ khi tìm kiếm ghi chú." },
      { status: 500 },
    );
  }
}
