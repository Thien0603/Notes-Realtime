import type {
  Database,
  FontSizePreference,
  Json,
  ReadingFontPreference,
  ShareRole,
  TagColorToken,
  ThemePreference,
} from "./database";

export type ProfileRecord = Database["public"]["Tables"]["profiles"]["Row"];
export type FolderRecord = Database["public"]["Tables"]["folders"]["Row"];
export type NoteRow = Database["public"]["Tables"]["notes"]["Row"];
export type TagRecord = Database["public"]["Tables"]["tags"]["Row"];
export type NoteShareRecord = Database["public"]["Tables"]["note_shares"]["Row"];
export type NoteVersionRecord =
  Database["public"]["Tables"]["note_versions"]["Row"];
export type NoteAttachmentRecord =
  Database["public"]["Tables"]["note_attachments"]["Row"];

export type {
  FontSizePreference,
  Json,
  ReadingFontPreference,
  ShareRole,
  TagColorToken,
  ThemePreference,
};

export interface NoteRecord extends Omit<NoteRow, "password_hash"> {
  is_locked: boolean;
  tags?: TagRecord[];
  shares?: NoteShareRecord[];
  attachments_count?: number;
}

export type SyncStatus =
  | "synced"
  | "syncing"
  | "offline"
  | "connecting"
  | "error";

export interface CollaboratorPresence {
  userId: string;
  displayName: string;
  avatarUrl: string | null;
  color: string;
  role: ShareRole | "owner";
  lastActiveAt: number;
}

export interface NoteLockSession {
  noteId: string;
  userId: string;
  unlockedAt: number;
  expiresAt: number;
}
