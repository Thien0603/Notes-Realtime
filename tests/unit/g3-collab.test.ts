import { afterEach, describe, expect, it, vi } from "vitest";
import { Awareness, applyAwarenessUpdate, encodeAwarenessUpdate } from "y-protocols/awareness";
import * as Y from "yjs";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import {
  COLLABORATOR_CURSOR_COLORS,
  extractAwarenessCollaborators,
  pickCollaboratorColor,
  setLocalAwarenessUser,
} from "@/lib/collab/awareness";
import { SupabaseYjsProvider } from "@/lib/collab/yjs-provider";
import {
  base64ToUint8Array,
  createDebouncedSnapshotSaver,
  uint8ArrayToBase64,
} from "@/lib/sync/snapshot";

interface BroadcastHandler {
  event: string;
  callback: (message: { payload?: unknown }) => void;
}

/**
 * Tạo cặp SupabaseClient giả lập kết nối chung một phòng broadcast trong bộ nhớ.
 */
function createMockRealtimeHub() {
  const peers = new Set<{
    clientId: string;
    handlers: BroadcastHandler[];
  }>();

  function createClientMock(clientId: string): SupabaseClient<Database> {
    const handlers: BroadcastHandler[] = [];
    const peerEntry = { clientId, handlers };
    peers.add(peerEntry);

    const channelMock = {
      on(
        _type: string,
        filter: { event: string },
        callback: (message: { payload?: unknown }) => void,
      ) {
        handlers.push({ event: filter.event, callback });
        return channelMock;
      },
      subscribe(cb?: (status: string, err?: Error) => void) {
        queueMicrotask(() => {
          cb?.("SUBSCRIBED");
        });
        return channelMock;
      },
      async send(msg: { type: string; event: string; payload?: unknown }) {
        for (const peer of peers) {
          if (peer.clientId === clientId) continue;
          for (const h of peer.handlers) {
            if (h.event === msg.event) {
              h.callback({ payload: msg.payload });
            }
          }
        }
        return "ok";
      },
    };

    return {
      channel: () => channelMock,
      removeChannel: async () => {
        peers.delete(peerEntry);
        return "ok";
      },
    } as unknown as SupabaseClient<Database>;
  }

  return { createClientMock };
}

describe("Gói 3 — Yjs CRDT, Base64 Snapshot, Awareness & Realtime Provider", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("hợp nhất 2 Y.Doc chỉnh sửa offline song song trên cùng 1 đoạn văn mà không mất chữ", () => {
    // Khởi tạo tài liệu gốc đồng bộ ban đầu
    const seedDoc = new Y.Doc();
    const seedFrag = seedDoc.getXmlFragment("default");
    const seedParagraph = new Y.XmlElement("paragraph");
    const seedText = new Y.XmlText("Nội dung gốc: ");
    seedParagraph.insert(0, [seedText]);
    seedFrag.insert(0, [seedParagraph]);
    const initialUpdate = Y.encodeStateAsUpdate(seedDoc);

    // Tạo 2 bản sao offline tách biệt
    const docA = new Y.Doc();
    const docB = new Y.Doc();
    Y.applyUpdate(docA, initialUpdate);
    Y.applyUpdate(docB, initialUpdate);

    // Chỉnh sửa song song khi offline trên cùng XmlText của đoạn văn đầu tiên
    const textA = (
      docA.getXmlFragment("default").get(0) as Y.XmlElement
    ).get(0) as Y.XmlText;
    const textB = (
      docB.getXmlFragment("default").get(0) as Y.XmlElement
    ).get(0) as Y.XmlText;

    textA.insert(textA.length, "[A thêm tiếng Việt có dấu] ");
    textB.insert(textB.length, "[B bổ sung song song]");

    // Trao đổi delta qua lại theo đúng giao thức stateVector (sync-step-1 / sync-step-2)
    const vectorA = Y.encodeStateVector(docA);
    const vectorB = Y.encodeStateVector(docB);
    const diffForA = Y.encodeStateAsUpdate(docB, vectorA);
    const diffForB = Y.encodeStateAsUpdate(docA, vectorB);

    Y.applyUpdate(docA, diffForA);
    Y.applyUpdate(docB, diffForB);

    const finalA = docA.getXmlFragment("default").toJSON();
    const finalB = docB.getXmlFragment("default").toJSON();

    expect(finalA).toBe(finalB);
    expect(finalA).toContain("Nội dung gốc:");
    expect(finalA).toContain("[A thêm tiếng Việt có dấu]");
    expect(finalA).toContain("[B bổ sung song song]");
  });

  it("chuyển đổi uint8ArrayToBase64 và base64ToUint8Array chính xác (roundtrip)", () => {
    // Mảng rỗng
    const empty = new Uint8Array(0);
    expect(uint8ArrayToBase64(empty)).toBe("");
    expect(base64ToUint8Array("")).toEqual(empty);

    // Dữ liệu nhị phân tùy ý
    const binary = new Uint8Array([0, 1, 15, 127, 128, 200, 255]);
    const binaryB64 = uint8ArrayToBase64(binary);
    expect(base64ToUint8Array(binaryB64)).toEqual(binary);

    // Dữ liệu lớn (> 64KB) kiểm tra an toàn chunking
    const large = new Uint8Array(96 * 1024);
    for (let i = 0; i < large.length; i += 1) {
      large[i] = i % 256;
    }
    const largeB64 = uint8ArrayToBase64(large);
    expect(base64ToUint8Array(largeB64)).toEqual(large);

    // Roundtrip Y.Doc state tiếng Việt
    const ydoc = new Y.Doc();
    const text = ydoc.getText("note");
    text.insert(0, "QuietDesk — Tài liệu kiến trúc hệ thống");
    const encodedState = Y.encodeStateAsUpdate(ydoc);
    const restoredBytes = base64ToUint8Array(uint8ArrayToBase64(encodedState));

    const restoredDoc = new Y.Doc();
    Y.applyUpdate(restoredDoc, restoredBytes);
    expect(restoredDoc.getText("note").toString()).toBe(
      "QuietDesk — Tài liệu kiến trúc hệ thống",
    );
  });

  it("trích xuất danh sách cộng tác viên từ Awareness và gộp trùng chính xác", () => {
    const docLocal = new Y.Doc();
    const awarenessLocal = new Awareness(docLocal);

    setLocalAwarenessUser(awarenessLocal, {
      id: "user-1",
      displayName: "Nguyễn Văn A",
      avatarUrl: "https://example.com/a.png",
      role: "owner",
    });

    // Mô phỏng 2 remote peers: user-2 (2 tab, tab sau mới hơn) và 1 client rỗng
    const docRemote1 = new Y.Doc();
    const awarenessRemote1 = new Awareness(docRemote1);
    awarenessRemote1.setLocalStateField("user", {
      userId: "user-2",
      displayName: "Trần Thị B (cũ)",
      avatarUrl: null,
      color: "#15803D",
      role: "editor",
      lastActiveAt: 1000,
    });

    const docRemote2 = new Y.Doc();
    const awarenessRemote2 = new Awareness(docRemote2);
    awarenessRemote2.setLocalStateField("user", {
      userId: "user-2",
      displayName: "Trần Thị B",
      avatarUrl: null,
      color: "#15803D",
      role: "editor",
      lastActiveAt: 2000,
    });

    const docEmpty = new Y.Doc();
    const awarenessEmpty = new Awareness(docEmpty);

    applyAwarenessUpdate(
      awarenessLocal,
      encodeAwarenessUpdate(awarenessRemote1, [docRemote1.clientID]),
      "remote",
    );
    applyAwarenessUpdate(
      awarenessLocal,
      encodeAwarenessUpdate(awarenessRemote2, [docRemote2.clientID]),
      "remote",
    );
    applyAwarenessUpdate(
      awarenessLocal,
      encodeAwarenessUpdate(awarenessEmpty, [docEmpty.clientID]),
      "remote",
    );

    const all = extractAwarenessCollaborators(awarenessLocal);
    expect(all).toHaveLength(2);
    expect(all.map((c) => c.userId).sort()).toEqual(["user-1", "user-2"]);

    const user2 = all.find((c) => c.userId === "user-2");
    expect(user2?.displayName).toBe("Trần Thị B");
    expect(user2?.role).toBe("editor");

    const remoteOnly = extractAwarenessCollaborators(awarenessLocal, {
      includeLocal: false,
    });
    expect(remoteOnly).toHaveLength(1);
    expect(remoteOnly[0]?.userId).toBe("user-2");

    // Kiểm tra màu con trỏ nhất quán trong bảng màu DESIGN.md
    const pickedColor = pickCollaboratorColor("user-1");
    expect(COLLABORATOR_CURSOR_COLORS).toContain(pickedColor);
    expect(pickCollaboratorColor("user-1")).toBe(pickedColor);

    awarenessLocal.destroy();
    awarenessRemote1.destroy();
    awarenessRemote2.destroy();
    awarenessEmpty.destroy();
  });

  it("đồng bộ 2 peer qua SupabaseYjsProvider và chặn broadcast sửa đổi khi canEdit=false", async () => {
    const hub = createMockRealtimeHub();
    const docEditor = new Y.Doc();
    const docViewer = new Y.Doc();
    const awarenessEditor = new Awareness(docEditor);
    const awarenessViewer = new Awareness(docViewer);

    docEditor.getText("content").insert(0, "Kế hoạch Sprint 1");

    const editorProvider = new SupabaseYjsProvider({
      supabase: hub.createClientMock("editor"),
      noteId: "note-123",
      ydoc: docEditor,
      awareness: awarenessEditor,
      canEdit: true,
    });

    const viewerProvider = new SupabaseYjsProvider({
      supabase: hub.createClientMock("viewer"),
      noteId: "note-123",
      ydoc: docViewer,
      awareness: awarenessViewer,
      canEdit: false,
    });

    // Chờ microtask subscribe + handshake sync-step-1/2 hoàn tất
    await new Promise((resolve) => setTimeout(resolve, 30));

    expect(docViewer.getText("content").toString()).toBe("Kế hoạch Sprint 1");

    // Editor sửa tiếp -> Viewer nhận được
    docEditor.getText("content").insert(docEditor.getText("content").length, " — Mục tiêu 2");
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(docViewer.getText("content").toString()).toBe(
      "Kế hoạch Sprint 1 — Mục tiêu 2",
    );

    // Viewer cố tình sửa cục bộ -> không được broadcast sang Editor
    docViewer.getText("content").insert(0, "[HACK] ");
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(docEditor.getText("content").toString()).toBe(
      "Kế hoạch Sprint 1 — Mục tiêu 2",
    );

    await editorProvider.destroy();
    await viewerProvider.destroy();
    awarenessEditor.destroy();
    awarenessViewer.destroy();
  });

  it("debounce snapshot saver 1500ms và xếp hàng đợi khi offline", async () => {
    vi.useFakeTimers();

    let online = false;
    const savedCalls: Array<{ title?: string }> = [];

    const saver = createDebouncedSnapshotSaver({
      delayMs: 1500,
      isOnline: () => online,
      onSave: async (input) => {
        savedCalls.push({ title: input?.title });
      },
    });

    saver.schedule({ title: "Nháp 1" });
    saver.schedule({ title: "Nháp 2" });
    expect(saver.hasPending()).toBe(true);

    // Sau 1500ms khi đang offline -> không gọi onSave mà giữ lại trong hàng đợi
    await vi.advanceTimersByTimeAsync(1500);
    expect(savedCalls).toHaveLength(0);
    expect(saver.hasPending()).toBe(true);

    // Khi có mạng trở lại và flush -> chỉ lưu bản hợp nhất mới nhất
    online = true;
    await saver.flush();
    expect(savedCalls).toEqual([{ title: "Nháp 2" }]);
    expect(saver.hasPending()).toBe(false);

    saver.destroy();
  });
});
