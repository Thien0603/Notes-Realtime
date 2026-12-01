"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Awareness } from "y-protocols/awareness";
import * as Y from "yjs";
import type {
  SaveSnapshotInput,
  UseNoteSyncOptions,
  UseNoteSyncResult,
} from "@/types/contracts";
import type { SyncStatus } from "@/types/notes";
import { createClient } from "@/lib/supabase/client";
import { setLocalAwarenessUser } from "@/lib/collab/awareness";
import { createLocalYjsPersistence } from "@/lib/collab/indexeddb";
import {
  SupabaseYjsProvider,
  type RealtimeSupabaseClient,
} from "@/lib/collab/yjs-provider";
import {
  base64ToUint8Array,
  createDebouncedSnapshotSaver,
  uint8ArrayToBase64,
  type DebouncedSnapshotSaver,
} from "@/lib/sync/snapshot";
import { usePresence } from "./usePresence";

interface DocBundle {
  noteId: string;
  ydoc: Y.Doc;
  awareness: Awareness;
}

const INITIAL_SERVER_ORIGIN = "initial-server-state";

/**
 * Hook trung tâm quản lý Yjs CRDT, lưu cục bộ IndexedDB (offline-first),
 * đồng bộ real-time qua Supabase Realtime và lưu snapshot lên PostgreSQL.
 */
export function useNoteSync(options: UseNoteSyncOptions): UseNoteSyncResult {
  const {
    noteId,
    initialYdocBase64,
    canEdit,
    user,
    channelTopic,
    enabled = true,
  } = options;

  const bundleRef = useRef<DocBundle | null>(null);
  if (!bundleRef.current || bundleRef.current.noteId !== noteId) {
    if (bundleRef.current) {
      bundleRef.current.awareness.destroy();
      bundleRef.current.ydoc.destroy();
    }
    const ydoc = new Y.Doc();
    const awareness = new Awareness(ydoc);
    bundleRef.current = { noteId, ydoc, awareness };
  }

  const { ydoc, awareness } = bundleRef.current;

  // Khoi tao dong nhat giua SSR va Client (Node 22 co navigator nhung navigator.onLine la undefined)
  const [isOnline, setIsOnline] = useState<boolean>(true);
  const [status, setStatus] = useState<SyncStatus>(() =>
    enabled ? "connecting" : "offline",
  );
  const [isSyncedLocal, setIsSyncedLocal] = useState<boolean>(false);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const appliedInitialRef = useRef<{ noteId: string; value: string | null }>({
    noteId,
    value: null,
  });
  const idbPersistenceRef = useRef<unknown>(null);
  const providerRef = useRef<SupabaseYjsProvider | null>(null);
  const saverRef = useRef<DebouncedSnapshotSaver | null>(null);

  const supabase = useMemo(() => {
    try {
      return createClient();
    } catch {
      return null;
    }
  }, []);

  // Nạp initialYdocBase64 từ server vào Y.Doc (hợp nhất CRDT an toàn)
  useEffect(() => {
    if (!initialYdocBase64) return;
    if (
      appliedInitialRef.current.noteId === noteId &&
      appliedInitialRef.current.value === initialYdocBase64
    ) {
      return;
    }

    try {
      const bytes = base64ToUint8Array(initialYdocBase64);
      if (bytes.byteLength > 0) {
        Y.applyUpdate(ydoc, bytes, INITIAL_SERVER_ORIGIN);
      }
      appliedInitialRef.current = { noteId, value: initialYdocBase64 };
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Không thể giải mã dữ liệu ghi chú ban đầu.",
      );
    }
  }, [noteId, initialYdocBase64, ydoc]);

  // Cập nhật thông tin người dùng cục bộ trên Awareness
  useEffect(() => {
    setLocalAwarenessUser(awareness, {
      id: user.id,
      displayName: user.displayName,
      avatarUrl: user.avatarUrl,
      color: user.color,
      role: canEdit ? "editor" : "viewer",
    });
  }, [awareness, user.id, user.displayName, user.avatarUrl, user.color, canEdit]);

  // Gắn y-indexeddb để lưu offline tức thì và tự động hợp nhất khi mở lại
  useEffect(() => {
    setIsSyncedLocal(false);
    const localHandle = createLocalYjsPersistence(noteId, ydoc, {
      onSynced: () => setIsSyncedLocal(true),
      onError: () => {
        // Fallback vẫn hoạt động bình thường trên bộ nhớ nếu IndexedDB bị chặn
        setIsSyncedLocal(false);
      },
    });
    idbPersistenceRef.current = localHandle.persistence;

    return () => {
      idbPersistenceRef.current = null;
      void localHandle.destroy();
    };
  }, [noteId, ydoc]);

  // Theo dõi trạng thái mạng trình duyệt (online / offline) sau hydration
  useEffect(() => {
    if (typeof window === "undefined") return;

    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      setIsOnline(false);
      setStatus("offline");
    }

    const handleOnline = () => {
      setIsOnline(true);
      setError(null);
      if (enabled) {
        setStatus("connecting");
      }
    };

    const handleOffline = () => {
      setIsOnline(false);
      setStatus("offline");
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [enabled]);

  // Thực thi gọi API PATCH /api/notes/:id lưu snapshot lên PostgreSQL
  const performSnapshotUpload = useCallback(
    async (input?: SaveSnapshotInput): Promise<void> => {
      if (!canEdit) {
        return;
      }

      if (typeof navigator !== "undefined" && navigator.onLine === false) {
        setStatus("offline");
        throw new Error("Đang ngoại tuyến, snapshot đã được xếp vào hàng đợi.");
      }

      const ydocBytes = Y.encodeStateAsUpdate(ydoc);
      const ydocBase64 = uint8ArrayToBase64(ydocBytes);

      setStatus("syncing");
      const response = await fetch(`/api/notes/${encodeURIComponent(noteId)}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ydocBase64,
          ...(input?.title !== undefined ? { title: input.title } : {}),
          ...(input?.contentJson !== undefined
            ? { contentJson: input.contentJson }
            : {}),
          ...(input?.contentText !== undefined
            ? { contentText: input.contentText }
            : {}),
          ...(input?.createVersion !== undefined
            ? { createVersion: input.createVersion }
            : {}),
          ...(input?.summary !== undefined ? { summary: input.summary } : {}),
        }),
      });

      if (!response.ok) {
        let message = "Không thể lưu snapshot ghi chú.";
        try {
          const payload = (await response.json()) as { error?: string };
          if (payload.error) {
            message = payload.error;
          }
        } catch {
          // Bỏ qua lỗi parse JSON
        }
        setError(message);
        setStatus("error");
        throw new Error(message);
      }

      const result = (await response.json()) as {
        note?: { updated_at?: string };
      };
      setLastSavedAt(result.note?.updated_at ?? new Date().toISOString());
      setError(null);
      setStatus(
        typeof navigator !== "undefined" && navigator.onLine === false
          ? "offline"
          : "synced",
      );
    },
    [canEdit, noteId, ydoc],
  );

  // Thiết lập debounced snapshot saver (1500ms) + tự động lưu khi có update từ editor
  useEffect(() => {
    const saver = createDebouncedSnapshotSaver({
      delayMs: 1500,
      onSave: performSnapshotUpload,
      onError: (err) => {
        if (typeof navigator !== "undefined" && navigator.onLine === false) {
          setStatus("offline");
          return;
        }
        setError(
          err instanceof Error ? err.message : "Lỗi đồng bộ snapshot lên máy chủ.",
        );
      },
    });

    saverRef.current = saver;

    const handleDocUpdate = (_update: Uint8Array, origin: unknown) => {
      if (!canEdit || !enabled) return;
      if (
        origin === INITIAL_SERVER_ORIGIN ||
        origin === providerRef.current ||
        (idbPersistenceRef.current !== null &&
          origin === idbPersistenceRef.current)
      ) {
        return;
      }

      saver.schedule();
    };

    ydoc.on("update", handleDocUpdate);

    return () => {
      ydoc.off("update", handleDocUpdate);
      saverRef.current = null;
      saver.destroy();
    };
  }, [canEdit, enabled, performSnapshotUpload, ydoc]);

  // Kết nối SupabaseYjsProvider khi online và enabled !== false
  useEffect(() => {
    if (!enabled) {
      setStatus("offline");
      return;
    }

    if (!isOnline) {
      setStatus("offline");
      return;
    }

    if (!supabase) {
      setStatus("error");
      setError("Chưa cấu hình kết nối Supabase.");
      return;
    }

    setStatus("connecting");
    const provider = new SupabaseYjsProvider({
      supabase: supabase as unknown as RealtimeSupabaseClient,
      noteId,
      ydoc,
      awareness,
      canEdit,
      channelTopic,
      onStatusChange: (nextStatus) => {
        setStatus(nextStatus);
        if (nextStatus === "synced") {
          setError(null);
        }
      },
      onError: (message) => {
        setError(message);
      },
    });

    providerRef.current = provider;

    return () => {
      providerRef.current = null;
      void provider.destroy();
    };
  }, [awareness, canEdit, channelTopic, enabled, isOnline, noteId, supabase, ydoc]);

  // Dọn dẹp Y.Doc & Awareness khi component unmount hoàn toàn
  useEffect(() => {
    const currentBundle = bundleRef.current;
    return () => {
      if (currentBundle && currentBundle.noteId !== noteId) {
        currentBundle.awareness.destroy();
        currentBundle.ydoc.destroy();
      }
    };
  }, [noteId]);

  const collaborators = usePresence(awareness, { includeLocal: true });

  const saveSnapshot = useCallback(
    async (input?: SaveSnapshotInput): Promise<void> => {
      if (!canEdit) return;
      if (saverRef.current) {
        await saverRef.current.flush(input);
        return;
      }
      await performSnapshotUpload(input);
    },
    [canEdit, performSnapshotUpload],
  );

  const isSyncedRemote = status === "synced" && isOnline && enabled;

  return {
    ydoc,
    awareness,
    status,
    isSyncedLocal,
    isSyncedRemote,
    collaborators,
    lastSavedAt,
    error,
    saveSnapshot,
  };
}
