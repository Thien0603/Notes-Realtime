import type * as Y from "yjs";
import type { Awareness } from "y-protocols/awareness";
import type {
  CollaboratorPresence,
  Json,
  NoteShareRecord,
  ShareRole,
  SyncStatus,
} from "./notes";

export interface NoteSyncUser {
  id: string;
  displayName: string;
  avatarUrl: string | null;
  color?: string;
}

export interface UseNoteSyncOptions {
  noteId: string;
  initialYdocBase64?: string | null;
  canEdit: boolean;
  user: NoteSyncUser;
  channelTopic?: string;
  enabled?: boolean;
}

export interface SaveSnapshotInput {
  title?: string;
  contentJson?: Json;
  contentText?: string;
  createVersion?: boolean;
  summary?: string;
}

export interface UseNoteSyncResult {
  ydoc: Y.Doc;
  awareness: Awareness;
  status: SyncStatus;
  isSyncedLocal: boolean;
  isSyncedRemote: boolean;
  collaborators: CollaboratorPresence[];
  lastSavedAt: string | null;
  error: string | null;
  saveSnapshot: (input?: SaveSnapshotInput) => Promise<void>;
}

export interface ShareDialogProps {
  noteId: string;
  noteTitle: string;
  isOwner: boolean;
  initialShares: NoteShareRecord[];
  initialPublicToken: string | null;
  initialPublicRole: ShareRole | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export interface NoteLockSettingsProps {
  noteId: string;
  isLocked: boolean;
  isOwner: boolean;
  onLockChanged?: (locked: boolean) => void;
}
