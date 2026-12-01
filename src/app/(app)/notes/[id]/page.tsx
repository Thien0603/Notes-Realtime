import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { isSupabaseConfigured } from "@/lib/env";
import { decodeBytea } from "@/lib/supabase/bytea";
import { createClient } from "@/lib/supabase/server";
import {
  deriveNoteChannelTopic,
  isNoteUnlockedForRequest,
} from "@/lib/security/note-lock";
import { NoteLockGate } from "@/components/lock";
import { NoteEditor } from "@/components/editor";
import type {
  FolderRecord,
  NoteRecord,
  NoteRow,
  NoteShareRecord,
  ProfileRecord,
  TagRecord,
} from "@/types/notes";

export const dynamic = "force-dynamic";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface NotePageProps {
  params: Promise<{ id: string }>;
}

export default async function NoteDetailPage({ params }: NotePageProps) {
  const { id } = await params;

  if (!UUID_REGEX.test(id)) {
    notFound();
  }

  if (!isSupabaseConfigured()) {
    return (
      <main className="mx-auto max-w-3xl px-6 py-16">
        <h1 className="text-xl font-bold text-[var(--color-ink-primary)]">
          Chưa cấu hình kết nối Supabase
        </h1>
        <p className="mt-2 text-sm text-[var(--color-ink-secondary)]">
          Vui lòng thiết lập biến môi trường trong <code>.env.local</code> để
          mở trình soạn thảo ghi chú.
        </p>
        <Link
          href="/notes"
          className="mt-4 inline-flex rounded-[6px] border border-[var(--color-border)] px-3 py-1.5 text-xs font-medium text-[var(--color-ink-primary)] hover:bg-[var(--color-rail)]"
        >
          Quay lại danh sách
        </Link>
      </main>
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/login?next=${encodeURIComponent(`/notes/${id}`)}`);
  }

  const { data: noteData, error: noteError } = await supabase
    .from("notes")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  const noteRow = noteData as NoteRow | null;

  if (noteError || !noteRow) {
    notFound();
  }

  const isOwner = noteRow.user_id === user.id;

  if (noteRow.deleted_at !== null && !isOwner) {
    notFound();
  }

  let canEdit = isOwner && noteRow.deleted_at === null;
  if (!isOwner) {
    const { data: shareData } = await supabase
      .from("note_shares")
      .select("role")
      .eq("note_id", id)
      .eq("user_id", user.id)
      .maybeSingle();

    const shareRow = shareData as Pick<NoteShareRecord, "role"> | null;
    if (!shareRow) {
      notFound();
    }
    canEdit = shareRow.role === "editor" && noteRow.deleted_at === null;
  }

  const isLocked = Boolean(noteRow.password_hash);
  if (isLocked) {
    const unlocked = await isNoteUnlockedForRequest(noteRow.id, user.id);
    if (!unlocked) {
      return <NoteLockGate noteId={noteRow.id} noteTitle={noteRow.title} />;
    }
  }

  const [profileRes, foldersRes, availableTagsRes, noteTagsRes, sharesRes] =
    await Promise.all([
      supabase
        .from("profiles")
        .select("display_name, avatar_url, reading_font, font_size")
        .eq("id", user.id)
        .maybeSingle(),
      isOwner
        ? supabase
            .from("folders")
            .select("*")
            .eq("user_id", user.id)
            .order("position", { ascending: true })
        : Promise.resolve({ data: [] as FolderRecord[], error: null }),
      isOwner
        ? supabase
            .from("tags")
            .select("*")
            .eq("user_id", user.id)
            .order("name", { ascending: true })
        : Promise.resolve({ data: [] as TagRecord[], error: null }),
      supabase.from("note_tags").select("tag_id").eq("note_id", id),
      isOwner
        ? supabase
            .from("note_shares")
            .select("*")
            .eq("note_id", id)
            .order("created_at", { ascending: true })
        : Promise.resolve({ data: [] as NoteShareRecord[], error: null }),
    ]);

  const profileData = profileRes.data as Pick<
    ProfileRecord,
    "display_name" | "avatar_url" | "reading_font" | "font_size"
  > | null;
  const folderRows = (foldersRes.data ?? []) as FolderRecord[];
  const availableTagRows = (availableTagsRes.data ?? []) as TagRecord[];
  const noteTagRows = (noteTagsRes.data ?? []) as Array<{ tag_id: string }>;
  const shareRows = (sharesRes.data ?? []) as NoteShareRecord[];

  const attachedTagIds = new Set(noteTagRows.map((row) => row.tag_id));

  let attachedTags: TagRecord[] = [];
  if (attachedTagIds.size > 0) {
    if (isOwner) {
      attachedTags = availableTagRows.filter((t) => attachedTagIds.has(t.id));
    } else {
      const { data: sharedTagRows } = await supabase
        .from("tags")
        .select("*")
        .in("id", Array.from(attachedTagIds));
      attachedTags = (sharedTagRows ?? []) as TagRecord[];
    }
  }

  const ydocBytes = decodeBytea(noteRow.ydoc_state);
  const ydocBase64 = ydocBytes ? Buffer.from(ydocBytes).toString("base64") : null;

  const { password_hash: _omittedPasswordHash, ...safeNoteFields } = noteRow;
  void _omittedPasswordHash;

  const noteRecord: NoteRecord = {
    ...safeNoteFields,
    ydoc_state: ydocBase64,
    is_locked: isLocked,
    tags: attachedTags,
    shares: shareRows,
  };

  const displayName =
    profileData?.display_name ||
    (typeof user.user_metadata?.display_name === "string"
      ? user.user_metadata.display_name
      : "") ||
    user.email?.split("@")[0] ||
    "Người dùng";

  const channelTopic = deriveNoteChannelTopic(noteRow.id);

  return (
    <NoteEditor
      note={noteRecord}
      currentUser={{
        id: user.id,
        email: user.email ?? "",
        displayName,
        avatarUrl: profileData?.avatar_url ?? null,
        readingFont: profileData?.reading_font ?? "sans",
        fontSize: profileData?.font_size ?? "normal",
      }}
      isOwner={isOwner}
      canEdit={canEdit}
      channelTopic={channelTopic}
      folders={folderRows}
      availableTags={availableTagRows}
    />
  );
}
