/**
 * Script chuyển đổi dữ liệu ghi chú cũ (SQLite / MySQL dump) sang Supabase v2.
 * Cách chạy:
 *   npm run migrate:legacy -- --sqlite legacy/database.sqlite --target-email your@email.com
 *   hoặc với file export MySQL:
 *   npm run migrate:legacy -- --sql-dump legacy/tdtu_notes_db.sql --target-email your@email.com
 */
import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import type { Database, Json } from "../src/types/database";
import { encodeByteaHex } from "../src/lib/supabase/bytea";
import {
  encodeYjsFromProseMirrorJson,
  extractPlainTextFromJson,
  htmlToProseMirrorJson,
} from "./lib/prosemirror-yjs";

interface LegacyNoteRow {
  id: number | string;
  user_id: number | string;
  title: string;
  content: string | null;
  pinned_at: string | null;
  created_at?: string | null;
  updated_at?: string | null;
}

interface LegacyLabelRow {
  id: number | string;
  name: string;
}

interface LegacyNoteLabelRow {
  note_id: number | string;
  label_id: number | string;
}

interface LegacyImageRow {
  note_id: number | string;
  image_path: string;
}

interface LegacyDataset {
  notes: LegacyNoteRow[];
  labels: LegacyLabelRow[];
  noteLabels: LegacyNoteLabelRow[];
  images: LegacyImageRow[];
}

function getArgValue(flag: string): string | undefined {
  const idx = process.argv.indexOf(flag);
  if (idx !== -1 && idx + 1 < process.argv.length) {
    return process.argv[idx + 1];
  }
  return undefined;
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

async function readFromSqlite(sqlitePath: string): Promise<LegacyDataset> {
  if (!fs.existsSync(sqlitePath)) {
    throw new Error(`Không tìm thấy file SQLite tại: ${sqlitePath}`);
  }
  const sqliteModule = await import("node:sqlite");
  const db = new sqliteModule.DatabaseSync(sqlitePath);

  const hasTable = (table: string): boolean => {
    const row = db
      .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name=?")
      .get(table) as { name?: string } | undefined;
    return Boolean(row?.name);
  };

  const notes = hasTable("notes")
    ? (db.prepare("SELECT * FROM notes").all() as unknown as LegacyNoteRow[])
    : [];
  const labels = hasTable("labels")
    ? (db.prepare("SELECT * FROM labels").all() as unknown as LegacyLabelRow[])
    : [];
  const noteLabels = hasTable("note_label")
    ? (db
        .prepare("SELECT * FROM note_label")
        .all() as unknown as LegacyNoteLabelRow[])
    : [];
  const images = hasTable("note_images")
    ? (db
        .prepare("SELECT * FROM note_images")
        .all() as unknown as LegacyImageRow[])
    : [];

  return { notes, labels, noteLabels, images };
}

function parseSqlInsertValues(sqlText: string, tableName: string): string[][] {
  const regex = new RegExp(
    `INSERT\\s+INTO\\s+\`?${tableName}\`?[^;]*?VALUES\\s*([\\s\\S]*?);`,
    "gi",
  );
  const rows: string[][] = [];
  let match: RegExpExecArray | null;

  while ((match = regex.exec(sqlText)) !== null) {
    const valuesBlock = match[1] ?? "";
    const tupleRegex = /\(([^()]*)\)/g;
    let tupleMatch: RegExpExecArray | null;
    while ((tupleMatch = tupleRegex.exec(valuesBlock)) !== null) {
      const rawFields = (tupleMatch[1] ?? "").split(/,(?=(?:[^']*'[^']*')*[^']*$)/);
      const cleaned = rawFields.map((field) => {
        const t = field.trim();
        if (t.toUpperCase() === "NULL") return "";
        if (t.startsWith("'") && t.endsWith("'")) {
          return t.slice(1, -1).replace(/\\'/g, "'").replace(/\\n/g, "\n");
        }
        return t;
      });
      rows.push(cleaned);
    }
  }
  return rows;
}

function readFromSqlDump(dumpPath: string): LegacyDataset {
  if (!fs.existsSync(dumpPath)) {
    throw new Error(`Không tìm thấy file SQL dump tại: ${dumpPath}`);
  }
  const sqlText = fs.readFileSync(dumpPath, "utf8");

  const notes = parseSqlInsertValues(sqlText, "notes").map((cols) => ({
    id: cols[0] ?? "",
    user_id: cols[1] ?? "",
    title: cols[2] ?? "Ghi chú cũ",
    content: cols[3] ?? "",
    pinned_at: cols[5] || null,
    created_at: cols[6] || null,
    updated_at: cols[7] || null,
  }));

  const labels = parseSqlInsertValues(sqlText, "labels").map((cols) => ({
    id: cols[0] ?? "",
    name: cols[2] ?? "Nhãn cũ",
  }));

  const noteLabels = parseSqlInsertValues(sqlText, "note_label").map(
    (cols) => ({
      note_id: cols[1] ?? "",
      label_id: cols[2] ?? "",
    }),
  );

  const images = parseSqlInsertValues(sqlText, "note_images").map((cols) => ({
    note_id: cols[1] ?? "",
    image_path: cols[2] ?? "",
  }));

  return { notes, labels, noteLabels, images };
}

async function main() {
  loadEnvLocalIfPresent();

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) {
    throw new Error(
      "Thiếu NEXT_PUBLIC_SUPABASE_URL hoặc SUPABASE_SERVICE_ROLE_KEY trong .env.local",
    );
  }

  const sqlitePath =
    getArgValue("--sqlite") ??
    path.resolve(process.cwd(), "legacy/database.sqlite");
  const sqlDumpPath = getArgValue("--sql-dump");
  const targetEmail = getArgValue("--target-email");

  const dataset = sqlDumpPath
    ? readFromSqlDump(sqlDumpPath)
    : await readFromSqlite(sqlitePath);

  console.log(
    `Đã đọc dữ liệu cũ: ${dataset.notes.length} ghi chú, ${dataset.labels.length} nhãn, ${dataset.images.length} ảnh.`,
  );

  if (dataset.notes.length === 0) {
    console.log(
      "Không có bản ghi ghi chú nào trong nguồn cũ (có thể database.sqlite cũ chưa chứa dữ liệu từ MySQL). Hãy dùng --sql-dump <duong-dan.sql> nếu muốn import từ MySQL, hoặc chạy npm run seed:samples.",
    );
    return;
  }

  const supabase = createClient<Database>(supabaseUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data: profiles, error: profileError } = await supabase
    .from("profiles")
    .select("id, email")
    .order("created_at", { ascending: true });

  if (profileError || !profiles || profiles.length === 0) {
    throw new Error(
      "Chưa có tài khoản nào trong bảng profiles trên Supabase. Hãy đăng ký 1 tài khoản trước khi import.",
    );
  }

  const targetProfile = targetEmail
    ? profiles.find((p) => p.email.toLowerCase() === targetEmail.toLowerCase())
    : profiles[0];

  if (!targetProfile) {
    throw new Error(`Không tìm thấy user có email ${targetEmail} trên Supabase.`);
  }

  const labelIdMap = new Map<string, string>();
  for (const label of dataset.labels) {
    const { data: existingTag } = await supabase
      .from("tags")
      .select("id")
      .eq("user_id", targetProfile.id)
      .eq("name", label.name)
      .maybeSingle();

    if (existingTag) {
      labelIdMap.set(String(label.id), existingTag.id);
      continue;
    }

    const { data: insertedTag, error: tagErr } = await supabase
      .from("tags")
      .insert({
        user_id: targetProfile.id,
        name: label.name,
        color_token: "cobalt",
      })
      .select("id")
      .single();

    if (!tagErr && insertedTag) {
      labelIdMap.set(String(label.id), insertedTag.id);
    }
  }

  let importedNotes = 0;
  for (const legacyNote of dataset.notes) {
    const pmDoc = htmlToProseMirrorJson(legacyNote.content);
    const ydocBytes = encodeYjsFromProseMirrorJson(pmDoc);
    const plainText = extractPlainTextFromJson(pmDoc);

    const { data: insertedNote, error: noteErr } = await supabase
      .from("notes")
      .insert({
        user_id: targetProfile.id,
        title: legacyNote.title || "Ghi chú cũ",
        ydoc_state: encodeByteaHex(ydocBytes),
        content_json: pmDoc as unknown as Json,
        content_text: plainText,
        pinned_at: legacyNote.pinned_at ?? null,
        updated_by: targetProfile.id,
      })
      .select("id")
      .single();

    if (noteErr || !insertedNote) {
      console.warn(`Bỏ qua ghi chú "${legacyNote.title}":`, noteErr?.message);
      continue;
    }

    importedNotes += 1;

    const attachedLabels = dataset.noteLabels.filter(
      (nl) => String(nl.note_id) === String(legacyNote.id),
    );
    for (const nl of attachedLabels) {
      const newTagId = labelIdMap.get(String(nl.label_id));
      if (newTagId) {
        await supabase
          .from("note_tags")
          .upsert({ note_id: insertedNote.id, tag_id: newTagId });
      }
    }

    const attachedImages = dataset.images.filter(
      (img) => String(img.note_id) === String(legacyNote.id),
    );
    for (const img of attachedImages) {
      const fileName = path.basename(img.image_path);
      const localImagePath = path.resolve(
        process.cwd(),
        "legacy/notes-images",
        fileName,
      );
      if (!fs.existsSync(localImagePath)) continue;

      const buffer = fs.readFileSync(localImagePath);
      const storagePath = `${insertedNote.id}/${fileName}`;
      const { error: uploadErr } = await supabase.storage
        .from("note-assets")
        .upload(storagePath, buffer, {
          contentType: "image/png",
          upsert: true,
        });

      if (!uploadErr) {
        await supabase.from("note_attachments").insert({
          note_id: insertedNote.id,
          user_id: targetProfile.id,
          storage_path: storagePath,
          file_name: fileName,
          mime_type: "image/png",
          size_bytes: buffer.byteLength,
        });
      }
    }
  }

  console.log(
    `Hoàn tất import ${importedNotes}/${dataset.notes.length} ghi chú vào tài khoản ${targetProfile.email}.`,
  );
}

main().catch((err) => {
  console.error("Lỗi migrate dữ liệu cũ:", err instanceof Error ? err.message : err);
  process.exit(1);
});
