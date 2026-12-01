import { IndexeddbPersistence } from "y-indexeddb";
import type * as Y from "yjs";

export interface LocalPersistenceHandle {
  persistence: IndexeddbPersistence | null;
  whenSynced: Promise<boolean>;
  destroy: () => Promise<void>;
  clear: () => Promise<void>;
}

export interface CreateLocalPersistenceOptions {
  dbName?: string;
  onSynced?: () => void;
  onError?: (error: unknown) => void;
}

export function getNoteIndexedDbName(noteId: string): string {
  return `note-ydoc-${noteId}`;
}

export function isIndexedDbAvailable(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.indexedDB !== "undefined" &&
    window.indexedDB !== null
  );
}

/**
 * Wrapper an toàn SSR cho y-indexeddb.
 * Khi chạy trên server hoặc trình duyệt không hỗ trợ IndexedDB sẽ trả về handle rỗng không lỗi.
 */
export function createLocalYjsPersistence(
  noteId: string,
  ydoc: Y.Doc,
  options?: CreateLocalPersistenceOptions,
): LocalPersistenceHandle {
  if (!isIndexedDbAvailable()) {
    return {
      persistence: null,
      whenSynced: Promise.resolve(false),
      destroy: async () => {},
      clear: async () => {},
    };
  }

  const dbName = options?.dbName ?? getNoteIndexedDbName(noteId);

  let persistence: IndexeddbPersistence;
  try {
    persistence = new IndexeddbPersistence(dbName, ydoc);
  } catch (error) {
    options?.onError?.(error);
    return {
      persistence: null,
      whenSynced: Promise.resolve(false),
      destroy: async () => {},
      clear: async () => {},
    };
  }

  let destroyed = false;

  const whenSynced = persistence.whenSynced
    .then(() => {
      if (!destroyed) {
        options?.onSynced?.();
      }
      return !destroyed;
    })
    .catch((error) => {
      if (!destroyed) {
        options?.onError?.(error);
      }
      return false;
    });

  return {
    persistence,
    whenSynced,
    destroy: async () => {
      if (destroyed) return;
      destroyed = true;
      try {
        await persistence.destroy();
      } catch {
        // Bỏ qua lỗi đóng DB khi unmount
      }
    },
    clear: async () => {
      if (destroyed) return;
      try {
        await persistence.clearData();
      } catch {
        // Bỏ qua lỗi xóa DB cục bộ
      }
    },
  };
}
