import Link from "next/link";
import { redirect } from "next/navigation";
import { AlertCircle } from "lucide-react";
import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import type { FolderRecord, ProfileRecord, TagRecord } from "@/types/notes";
import { asTypedSupabase } from "@/components/dashboard/typed-supabase";
import { SettingsClient } from "./SettingsClient";

export default async function SettingsPage() {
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
          <p className="mt-3 text-sm text-[var(--color-ink-secondary)]">
            Vui lòng cấu hình <code>.env.local</code> theo{" "}
            <code>.env.example</code> để quản lý tài khoản và cài đặt đồng bộ.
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

  const [profileRes, foldersRes, tagsRes] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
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
  ]);

  const fallbackProfile: ProfileRecord = {
    id: user.id,
    email: user.email ?? "",
    display_name:
      (user.user_metadata?.display_name as string | undefined) ||
      user.email?.split("@")[0] ||
      "Người dùng",
    avatar_url: (user.user_metadata?.avatar_url as string | undefined) ?? null,
    theme: "system",
    font_size: "normal",
    reading_font: "sans",
    created_at: user.created_at,
    updated_at: user.created_at,
  };

  const profile: ProfileRecord = profileRes.data ?? fallbackProfile;
  const folders: FolderRecord[] = foldersRes.data ?? [];
  const tags: TagRecord[] = tagsRes.data ?? [];

  return (
    <SettingsClient
      initialProfile={profile}
      folders={folders}
      tags={tags}
    />
  );
}
