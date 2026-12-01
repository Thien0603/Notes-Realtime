import Link from "next/link";
import { redirect } from "next/navigation";
import { AlertCircle } from "lucide-react";
import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import type { FolderRecord, NoteRecord, ProfileRecord, TagRecord } from "@/types/notes";
import type { WorkspaceFilter } from "@/components/layout";
import { DashboardClient } from "@/components/dashboard";
import { asTypedSupabase } from "@/components/dashboard/typed-supabase";

interface NotesPageProps {
  searchParams: Promise<{
    view?: string;
    folder?: string;
    tag?: string;
    new?: string;
  }>;
}

function parseInitialFilter(params: {
  view?: string;
  folder?: string;
  tag?: string;
}): WorkspaceFilter {
  if (params.folder) {
    return { type: "folder", folderId: params.folder };
  }
  if (params.tag) {
    return { type: "tag", tagId: params.tag };
  }
  if (params.view === "pinned") return { type: "pinned" };
  if (params.view === "shared") return { type: "shared" };
  if (params.view === "trash") return { type: "trash" };
  return { type: "all" };
}

export default async function NotesDashboardPage({
  searchParams,
}: NotesPageProps) {
  const params = await searchParams;

  if (!isSupabaseConfigured()) {
    return (
      <main className="mx-auto flex min-h-screen max-w-2xl flex-col justify-center px-6 py-16">
        <div className="rounded-[14px] border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
          <div className="flex items-center gap-2.5 text-[var(--color-offline)]">
            <AlertCircle className="h-5 w-5" strokeWidth={1.5} />
            <h1 className="text-lg font-bold text-[var(--color-ink-primary)]">
              Chưa cấu hình kết nối Supabase
            </h1>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-[var(--color-ink-secondary)]">
            Vui lòng sao chép <code>.env.example</code> thành{" "}
            <code>.env.local</code> và điền{" "}
            <code>NEXT_PUBLIC_SUPABASE_URL</code> cùng{" "}
            <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> để kích hoạt xác thực
            và đồng bộ ghi chú.
          </p>
          <div className="mt-5">
            <Link
              href="/"
              className="inline-flex items-center rounded-[6px] border border-[var(--color-border)] px-3.5 py-2 text-sm font-medium hover:bg-[var(--color-rail)]"
            >
              Về trang chủ
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const supabase = asTypedSupabase(await createClient());
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const [profileRes, foldersRes, tagsRes, notesRes, noteTagsRes] =
    await Promise.all([
      supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .maybeSingle(),
      supabase
        .from("folders")
        .select("*")
        .eq("user_id", user.id)
        .order("position", { ascending: true })
        .order("created_at", { ascending: true }),
      supabase
        .from("tags")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: true }),
      supabase
        .from("notes")
        .select(
          "id, user_id, folder_id, title, content_text, pinned_at, deleted_at, password_hash, public_share_token, public_share_role, updated_by, created_at, updated_at",
        )
        .order("pinned_at", { ascending: false, nullsFirst: false })
        .order("updated_at", { ascending: false }),
      supabase.from("note_tags").select("note_id, tag_id"),
    ]);

  const profile: ProfileRecord | null = profileRes.data ?? null;
  const folders: FolderRecord[] = foldersRes.data ?? [];
  const tags: TagRecord[] = tagsRes.data ?? [];

  const tagById = new Map<string, TagRecord>(tags.map((t) => [t.id, t]));
  const tagsByNoteId = new Map<string, TagRecord[]>();

  for (const relation of noteTagsRes.data ?? []) {
    const tag = tagById.get(relation.tag_id);
    if (!tag) continue;
    const existing = tagsByNoteId.get(relation.note_id) ?? [];
    existing.push(tag);
    tagsByNoteId.set(relation.note_id, existing);
  }

  // Chuyen doi sang NoteRecord an toan: luon loai bo password_hash va an noi dung ghi chu bi khoa
  const notes: NoteRecord[] = (notesRes.data ?? []).map((row) => {
    const isLocked = Boolean(row.password_hash);
    return {
      id: row.id,
      user_id: row.user_id,
      folder_id: row.folder_id,
      title: row.title,
      ydoc_state: null,
      content_json: null,
      content_text: isLocked ? "" : (row.content_text ?? ""),
      pinned_at: row.pinned_at,
      deleted_at: row.deleted_at,
      public_share_token: row.public_share_token,
      public_share_role: row.public_share_role,
      updated_by: row.updated_by,
      created_at: row.created_at,
      updated_at: row.updated_at,
      is_locked: isLocked,
      tags: tagsByNoteId.get(row.id) ?? [],
    };
  });

  return (
    <DashboardClient
      initialNotes={notes}
      initialFolders={folders}
      initialTags={tags}
      profile={profile}
      currentUserId={user.id}
      initialFilter={parseInitialFilter(params)}
      autoCreate={params.new === "1"}
    />
  );
}
