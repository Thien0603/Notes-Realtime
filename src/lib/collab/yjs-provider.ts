import type { RealtimeChannel, SupabaseClient } from "@supabase/supabase-js";
import {
  applyAwarenessUpdate,
  encodeAwarenessUpdate,
  removeAwarenessStates,
  type Awareness,
} from "y-protocols/awareness";
import * as Y from "yjs";
import type { Database } from "@/types/database";
import type { SyncStatus } from "@/types/notes";
import { base64ToUint8Array, uint8ArrayToBase64 } from "@/lib/sync/snapshot";
import { touchLocalAwareness } from "./awareness";

const EVENT_SYNC_STEP_1 = "yjs-sync-step-1";
const EVENT_SYNC_STEP_2 = "yjs-sync-step-2";
const EVENT_YJS_UPDATE = "yjs-update";
const EVENT_AWARENESS = "yjs-awareness";

type SyncStep1Payload = {
  senderClientId: number;
  targetClientId?: number;
  stateVector: string;
};

type SyncStep2Payload = {
  senderClientId: number;
  targetClientId?: number;
  update: string;
};

type YjsUpdatePayload = {
  senderClientId: number;
  update: string;
};

type AwarenessPayload = {
  senderClientId: number;
  update: string;
};

export type RealtimeSupabaseClient = Pick<
  SupabaseClient<Database>,
  "channel" | "removeChannel"
>;

export interface SupabaseYjsProviderOptions {
  supabase: RealtimeSupabaseClient;
  noteId: string;
  ydoc: Y.Doc;
  awareness: Awareness;
  canEdit: boolean;
  channelTopic?: string;
  isPrivate?: boolean;
  heartbeatIntervalMs?: number;
  autoConnect?: boolean;
  onStatusChange?: (status: SyncStatus) => void;
  onError?: (message: string) => void;
}

/**
 * Provider đồng bộ Yjs CRDT & Awareness thời gian thực qua Supabase Realtime Private Channel.
 */
export class SupabaseYjsProvider {
  public readonly noteId: string;
  public readonly topic: string;
  public readonly ydoc: Y.Doc;
  public readonly awareness: Awareness;
  public canEdit: boolean;

  private readonly supabase: RealtimeSupabaseClient;
  private readonly isPrivate: boolean;
  private readonly heartbeatIntervalMs: number;
  private readonly onStatusChange?: (status: SyncStatus) => void;
  private readonly onError?: (message: string) => void;

  private channel: RealtimeChannel | null = null;
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  private syncGraceTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly syncedPeers = new Set<number>();

  private status: SyncStatus = "connecting";
  private subscribed = false;
  private destroyed = false;

  constructor(options: SupabaseYjsProviderOptions) {
    this.supabase = options.supabase;
    this.noteId = options.noteId;
    this.ydoc = options.ydoc;
    this.awareness = options.awareness;
    this.canEdit = options.canEdit;
    this.topic = options.channelTopic ?? `note:${options.noteId}`;
    this.isPrivate =
      options.isPrivate ??
      process.env.NEXT_PUBLIC_REALTIME_PRIVATE === "true";
    this.heartbeatIntervalMs = options.heartbeatIntervalMs ?? 15_000;
    this.onStatusChange = options.onStatusChange;
    this.onError = options.onError;

    this.ydoc.on("update", this.handleDocUpdate);
    this.awareness.on("update", this.handleAwarenessUpdate);

    if (options.autoConnect !== false) {
      this.connect();
    }
  }

  public getStatus(): SyncStatus {
    return this.status;
  }

  public isSubscribed(): boolean {
    return this.subscribed;
  }

  public setCanEdit(canEdit: boolean): void {
    this.canEdit = canEdit;
  }

  public connect(): void {
    if (this.destroyed || this.channel) {
      return;
    }

    this.setStatus("connecting");

    const channel = this.supabase.channel(this.topic, {
      config: {
        broadcast: { self: false, ack: false },
        private: this.isPrivate,
      },
    });

    channel
      .on<SyncStep1Payload>(
        "broadcast",
        { event: EVENT_SYNC_STEP_1 },
        (message) => {
          if (message.payload) {
            this.handleSyncStep1(message.payload);
          }
        },
      )
      .on<SyncStep2Payload>(
        "broadcast",
        { event: EVENT_SYNC_STEP_2 },
        (message) => {
          if (message.payload) {
            this.handleSyncStep2(message.payload);
          }
        },
      )
      .on<YjsUpdatePayload>(
        "broadcast",
        { event: EVENT_YJS_UPDATE },
        (message) => {
          if (message.payload) {
            this.handleRemoteDocUpdate(message.payload);
          }
        },
      )
      .on<AwarenessPayload>(
        "broadcast",
        { event: EVENT_AWARENESS },
        (message) => {
          if (message.payload) {
            this.handleRemoteAwareness(message.payload);
          }
        },
      );

    this.channel = channel;

    channel.subscribe((subscribeStatus, err) => {
      if (this.destroyed) return;

      if (subscribeStatus === "SUBSCRIBED") {
        this.subscribed = true;
        this.setStatus("syncing");
        this.initiateHandshake();
        this.startHeartbeat();

        if (this.syncGraceTimer !== null) {
          clearTimeout(this.syncGraceTimer);
        }
        // Nếu không có peer khác phản hồi trong 250ms, coi như đã đồng bộ xong với kênh
        this.syncGraceTimer = setTimeout(() => {
          this.syncGraceTimer = null;
          if (!this.destroyed && this.subscribed && this.status === "syncing") {
            this.setStatus("synced");
          }
        }, 250);
      } else if (
        subscribeStatus === "CHANNEL_ERROR" ||
        subscribeStatus === "TIMED_OUT"
      ) {
        this.subscribed = false;
        this.stopTimers();
        const isOffline =
          typeof navigator !== "undefined" && navigator.onLine === false;
        this.setStatus(isOffline ? "offline" : "error");
        if (!isOffline) {
          this.onError?.(
            err?.message || "Không thể kết nối kênh cộng tác thời gian thực.",
          );
        }
      } else if (subscribeStatus === "CLOSED") {
        this.subscribed = false;
        this.stopTimers();
        const isOffline =
          typeof navigator !== "undefined" && navigator.onLine === false;
        this.setStatus(isOffline ? "offline" : "connecting");
      }
    });
  }

  public async destroy(): Promise<void> {
    if (this.destroyed) return;
    this.destroyed = true;

    this.stopTimers();
    this.ydoc.off("update", this.handleDocUpdate);
    this.awareness.off("update", this.handleAwarenessUpdate);

    if (this.subscribed && this.channel) {
      try {
        removeAwarenessStates(
          this.awareness,
          [this.ydoc.clientID],
          "local-disconnect",
        );
      } catch {
        // Bỏ qua nếu awareness đã dọn dẹp
      }
    }

    this.subscribed = false;
    this.syncedPeers.clear();

    const activeChannel = this.channel;
    this.channel = null;

    if (activeChannel) {
      try {
        await this.supabase.removeChannel(activeChannel);
      } catch {
        // Bỏ qua lỗi đóng kênh khi unmount
      }
    }
  }

  private setStatus(nextStatus: SyncStatus): void {
    if (this.status === nextStatus) return;
    this.status = nextStatus;
    this.onStatusChange?.(nextStatus);
  }

  private stopTimers(): void {
    if (this.heartbeatTimer !== null) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    if (this.syncGraceTimer !== null) {
      clearTimeout(this.syncGraceTimer);
      this.syncGraceTimer = null;
    }
  }

  private startHeartbeat(): void {
    if (this.heartbeatTimer !== null) {
      clearInterval(this.heartbeatTimer);
    }

    this.heartbeatTimer = setInterval(() => {
      if (this.destroyed || !this.subscribed) return;
      touchLocalAwareness(this.awareness);
    }, this.heartbeatIntervalMs);
  }

  private initiateHandshake(): void {
    const stateVector = Y.encodeStateVector(this.ydoc);
    void this.sendBroadcast(EVENT_SYNC_STEP_1, {
      senderClientId: this.ydoc.clientID,
      stateVector: uint8ArrayToBase64(stateVector),
    } satisfies SyncStep1Payload);

    this.broadcastLocalAwareness();
  }

  private broadcastLocalAwareness(): void {
    if (!this.subscribed) return;
    const encoded = encodeAwarenessUpdate(this.awareness, [this.ydoc.clientID]);
    void this.sendBroadcast(EVENT_AWARENESS, {
      senderClientId: this.ydoc.clientID,
      update: uint8ArrayToBase64(encoded),
    } satisfies AwarenessPayload);
  }

  private async sendBroadcast(event: string, payload: unknown): Promise<void> {
    if (this.destroyed || !this.subscribed || !this.channel) {
      return;
    }

    try {
      await this.channel.send({
        type: "broadcast",
        event,
        payload,
      });
    } catch (error) {
      // Viewer không có quyền INSERT trên realtime.messages sẽ bị từ chối gửi broadcast; không xem là crash
      if (this.canEdit) {
        this.onError?.(
          error instanceof Error
            ? error.message
            : "Lỗi gửi dữ liệu đồng bộ thời gian thực.",
        );
      }
    }
  }

  private readonly handleDocUpdate = (
    update: Uint8Array,
    origin: unknown,
  ): void => {
    if (this.destroyed || origin === this || !this.canEdit) {
      return;
    }
    if (!this.subscribed) {
      return;
    }

    void this.sendBroadcast(EVENT_YJS_UPDATE, {
      senderClientId: this.ydoc.clientID,
      update: uint8ArrayToBase64(update),
    } satisfies YjsUpdatePayload);
  };

  private readonly handleAwarenessUpdate = (
    changed: { added: number[]; updated: number[]; removed: number[] },
    origin: unknown,
  ): void => {
    if (this.destroyed || origin === this || !this.subscribed) {
      return;
    }

    const changedClients = changed.added
      .concat(changed.updated)
      .concat(changed.removed);

    if (changedClients.length === 0) {
      return;
    }

    const encoded = encodeAwarenessUpdate(this.awareness, changedClients);
    void this.sendBroadcast(EVENT_AWARENESS, {
      senderClientId: this.ydoc.clientID,
      update: uint8ArrayToBase64(encoded),
    } satisfies AwarenessPayload);
  };

  private handleSyncStep1(payload: SyncStep1Payload): void {
    if (this.destroyed || payload.senderClientId === this.ydoc.clientID) {
      return;
    }
    if (
      payload.targetClientId !== undefined &&
      payload.targetClientId !== this.ydoc.clientID
    ) {
      return;
    }

    try {
      const remoteVector = base64ToUint8Array(payload.stateVector);
      if (this.canEdit) {
        const diff = Y.encodeStateAsUpdate(this.ydoc, remoteVector);
        // Yjs update rỗng có độ dài 2 byte ([0, 0]); chỉ gửi khi thực sự có dữ liệu thiếu
        if (diff.byteLength > 2) {
          void this.sendBroadcast(EVENT_SYNC_STEP_2, {
            senderClientId: this.ydoc.clientID,
            targetClientId: payload.senderClientId,
            update: uint8ArrayToBase64(diff),
          } satisfies SyncStep2Payload);
        }
      }

      // Phản hồi Awareness để peer mới thấy con trỏ của mình ngay lập tức
      this.broadcastLocalAwareness();

      // Nếu chưa từng bắt tay ngược với peer này, gửi lại sync-step-1 có target để lấy phần thiếu từ họ
      if (!this.syncedPeers.has(payload.senderClientId)) {
        this.syncedPeers.add(payload.senderClientId);
        if (payload.targetClientId === undefined) {
          const localVector = Y.encodeStateVector(this.ydoc);
          void this.sendBroadcast(EVENT_SYNC_STEP_1, {
            senderClientId: this.ydoc.clientID,
            targetClientId: payload.senderClientId,
            stateVector: uint8ArrayToBase64(localVector),
          } satisfies SyncStep1Payload);
        }
      }
    } catch {
      // Bỏ qua gói tin hỏng
    }
  }

  private handleSyncStep2(payload: SyncStep2Payload): void {
    if (this.destroyed || payload.senderClientId === this.ydoc.clientID) {
      return;
    }
    if (
      payload.targetClientId !== undefined &&
      payload.targetClientId !== this.ydoc.clientID
    ) {
      return;
    }

    try {
      const update = base64ToUint8Array(payload.update);
      if (update.byteLength > 0) {
        Y.applyUpdate(this.ydoc, update, this);
      }
      if (this.syncGraceTimer !== null) {
        clearTimeout(this.syncGraceTimer);
        this.syncGraceTimer = null;
      }
      if (this.subscribed) {
        this.setStatus("synced");
      }
    } catch {
      // Bỏ qua gói sync lỗi định dạng
    }
  }

  private handleRemoteDocUpdate(payload: YjsUpdatePayload): void {
    if (this.destroyed || payload.senderClientId === this.ydoc.clientID) {
      return;
    }

    try {
      const update = base64ToUint8Array(payload.update);
      if (update.byteLength > 0) {
        Y.applyUpdate(this.ydoc, update, this);
      }
    } catch {
      // Bỏ qua gói update lỗi định dạng
    }
  }

  private handleRemoteAwareness(payload: AwarenessPayload): void {
    if (this.destroyed || payload.senderClientId === this.ydoc.clientID) {
      return;
    }

    try {
      const update = base64ToUint8Array(payload.update);
      if (update.byteLength > 0) {
        applyAwarenessUpdate(this.awareness, update, this);
      }
    } catch {
      // Bỏ qua gói awareness lỗi định dạng
    }
  }
}
