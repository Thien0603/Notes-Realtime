/**
 * Script dọn ghi chú mẫu cũ (nếu có) và chèn 3 ghi chú mẫu chuyên nghiệp bằng tiếng Việt vào Supabase.
 * Cách chạy:
 *   npx tsx scripts/seed-sample-notes.ts --user-email your@email.com
 */
import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import type { Database, Json } from "../src/types/database";
import { encodeByteaHex } from "../src/lib/supabase/bytea";
import { buildSampleNotes } from "./lib/sample-notes";

function getArgValue(flag: string): string | undefined {
  const idx = process.argv.indexOf(flag);
  if (idx !== -1 && idx + 1 < process.argv.length) {
    return process.argv[idx + 1];
  }
  const positional = process.argv
    .slice(2)
    .find((arg) => !arg.startsWith("-") && arg.includes("@"));
  return positional;
}

function loadEnvLocalIfPresent() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIndex = trimmed.indexOf("=");
    if (eqIndex === -1) continue;
    const key = trimmed.slice(0, eqIndex).trim();
    let val = trimmed.slice(eqIndex + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!(key in process.env)) {
      process.env[key] = val;
    }
  }
}

const LEGACY_SAMPLE_TITLES = [
  "Hướng dẫn định dạng & Khối nội dung trong TDTU Notes v2",
  "Kế hoạch học tập & công việc hàng ngày",
  "Ghi chú mẫu chia sẻ cộng tác — Đề tài Web Real-Time",
];

async function main() {
  loadEnvLocalIfPresent();

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) {
    throw new Error(
      "Thiếu NEXT_PUBLIC_SUPABASE_URL hoặc SUPABASE_SERVICE_ROLE_KEY trong .env.local",
    );
  }

  const userEmail = getArgValue("--user-email");
  const supabase = createClient<Database>(supabaseUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data: profiles, error: profileErr } = await supabase
    .from("profiles")
    .select("id, email")
    .order("created_at", { ascending: true });

  if (profileErr || !profiles || profiles.length === 0) {
    throw new Error(
      "Chưa tìm thấy người dùng nào trong bảng profiles. Hãy đăng ký tài khoản trên giao diện web trước.",
    );
  }

  const targetProfile = userEmail
    ? profiles.find((p) => p.email.toLowerCase() === userEmail.toLowerCase())
    : profiles[0];

  if (!targetProfile) {
    throw new Error(`Không tìm thấy tài khoản với email: ${userEmail}`);
  }

  // 1. Dọn các ghi chú mẫu cũ có chữ TDTU hoặc thuộc bộ mẫu học đường trước đây
  const { data: userNotes } = await supabase
    .from("notes")
    .select("id, title")
    .eq("user_id", targetProfile.id);

  const legacyIds = (userNotes ?? [])
    .filter(
      (n) =>
        /tdtu/i.test(n.title) || LEGACY_SAMPLE_TITLES.includes(n.title),
    )
    .map((n) => n.id);

  let removedCount = 0;
  if (legacyIds.length > 0) {
    const { error: deleteErr } = await supabase
      .from("notes")
      .delete()
      .in("id", legacyIds);
    if (!deleteErr) {
      removedCount = legacyIds.length;
    }
  }

  // Dọn thư mục cũ "Sổ tay TDTU" và tag học đường cũ nếu không còn dùng
  await supabase
    .from("folders")
    .delete()
    .eq("user_id", targetProfile.id)
    .eq("name", "Sổ tay TDTU");

  await supabase
    .from("tags")
    .delete()
    .eq("user_id", targetProfile.id)
    .in("name", ["Học tập", "Đề tài Web", "Tính năng mới"]);

  // 2. Tạo thư mục mẫu "Không gian khởi đầu" nếu chưa có
  let folderId: string | null = null;
  const { data: existingFolder } = await supabase
    .from("folders")
    .select("id")
    .eq("user_id", targetProfile.id)
    .eq("name", "Không gian khởi đầu")
    .maybeSingle();

  if (existingFolder) {
    folderId = existingFolder.id;
  } else {
    const { data: newFolder } = await supabase
      .from("folders")
      .insert({
        user_id: targetProfile.id,
        name: "Không gian khởi đầu",
        position: 0,
      })
      .select("id")
      .single();
    folderId = newFolder?.id ?? null;
  }

  // 3. Chèn 3 ghi chú mẫu mới chuyên nghiệp
  const samples = buildSampleNotes();
  let createdCount = 0;

  for (const sample of samples) {
    const { data: existingNote } = await supabase
      .from("notes")
      .select("id")
      .eq("user_id", targetProfile.id)
      .eq("title", sample.title)
      .is("deleted_at", null)
      .maybeSingle();

    if (existingNote) {
      console.log(`Đã tồn tại ghi chú mẫu: "${sample.title}" -> bỏ qua.`);
      continue;
    }

    const { data: note, error: noteErr } = await supabase
      .from("notes")
      .insert({
        user_id: targetProfile.id,
        folder_id: folderId,
        title: sample.title,
        ydoc_state: encodeByteaHex(sample.ydocState),
        content_json: sample.doc as unknown as Json,
        content_text: sample.contentText,
        pinned_at: sample.pinned ? new Date().toISOString() : null,
        updated_by: targetProfile.id,
      })
      .select("id")
      .single();

    if (noteErr || !note) {
      console.warn(`Lỗi tạo ghi chú "${sample.title}":`, noteErr?.message);
      continue;
    }

    createdCount += 1;

    for (const tagDef of sample.tags) {
      const { data: existingTag } = await supabase
        .from("tags")
        .select("id")
        .eq("user_id", targetProfile.id)
        .eq("name", tagDef.name)
        .maybeSingle();

      let tagId = existingTag?.id;
      if (!tagId) {
        const { data: createdTag } = await supabase
          .from("tags")
          .insert({
            user_id: targetProfile.id,
            name: tagDef.name,
            color_token: tagDef.color,
          })
          .select("id")
          .single();
        tagId = createdTag?.id;
      }

      if (tagId) {
        await supabase
          .from("note_tags")
          .upsert({ note_id: note.id, tag_id: tagId });
      }
    }
  }

  console.log(
    `Đã dọn ${removedCount} ghi chú mẫu cũ và chèn mới ${createdCount} ghi chú mẫu chuyên nghiệp cho ${targetProfile.email}.`,
  );
}

main().catch((err) => {
  console.error("Lỗi seed dữ liệu mẫu:", err instanceof Error ? err.message : err);
  process.exit(1);
});
