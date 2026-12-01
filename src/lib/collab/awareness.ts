import type { Awareness } from "y-protocols/awareness";
import type { CollaboratorPresence, ShareRole } from "@/types/notes";

/**
 * Bảng màu con trỏ cộng tác viên hài hòa theo DESIGN.md ("The Quiet Study Desk").
 * Độ tương phản cao trên cả nền Mineral Canvas (#FAF9F6) và Graphite Canvas (#16181D).
 */
export const COLLABORATOR_CURSOR_COLORS = [
  "#2554C7", // Cobalt Ink
  "#15803D", // Pine Synced
  "#B45309", // Amber Offline
  "#BE185D", // Rose
  "#6D28D9", // Plum
  "#0F766E", // Teal
  "#4338CA", // Indigo
  "#C2410C", // Terracotta
] as const;

export interface AwarenessUserInput {
  id: string;
  displayName: string;
  avatarUrl: string | null;
  color?: string;
  role?: ShareRole | "owner";
}

export interface AwarenessUserState {
  userId?: string;
  id?: string;
  displayName?: string;
  name?: string;
  avatarUrl?: string | null;
  color?: string;
  role?: ShareRole | "owner";
  lastActiveAt?: number;
}

/**
 * Chọn màu con trỏ cố định dựa trên userId để mỗi người dùng có màu nhận diện nhất quán.
 */
export function pickCollaboratorColor(userId: string): string {
  if (!userId) {
    return COLLABORATOR_CURSOR_COLORS[0];
  }

  let hash = 2166136261;
  for (let i = 0; i < userId.length; i += 1) {
    hash ^= userId.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  const index = Math.abs(hash) % COLLABORATOR_CURSOR_COLORS.length;
  return COLLABORATOR_CURSOR_COLORS[index] ?? COLLABORATOR_CURSOR_COLORS[0];
}

/**
 * Gán thông tin người dùng cục bộ vào Yjs Awareness.
 * Lưu cả `name` và `displayName` để tương thích với @tiptap/extension-collaboration-caret.
 */
export function setLocalAwarenessUser(
  awareness: Awareness,
  user: AwarenessUserInput,
): void {
  const color = user.color?.trim() || pickCollaboratorColor(user.id);
  const role: ShareRole | "owner" = user.role ?? "editor";

  awareness.setLocalStateField("user", {
    userId: user.id,
    id: user.id,
    displayName: user.displayName,
    name: user.displayName,
    avatarUrl: user.avatarUrl ?? null,
    color,
    role,
    lastActiveAt: Date.now(),
  });
}

/**
 * Cập nhật dấu thời gian hoạt động gần nhất của client cục bộ cho heartbeat.
 */
export function touchLocalAwareness(awareness: Awareness): void {
  const localState = awareness.getLocalState();
  if (!localState || typeof localState !== "object") {
    return;
  }

  const currentUser = localState.user as AwarenessUserState | undefined;
  if (!currentUser) {
    return;
  }

  awareness.setLocalStateField("user", {
    ...currentUser,
    lastActiveAt: Date.now(),
  });
}

function normalizeRole(role: unknown): ShareRole | "owner" {
  if (role === "owner" || role === "editor" || role === "viewer") {
    return role;
  }
  return "viewer";
}

/**
 * Trích xuất danh sách cộng tác viên đang hiện diện từ Yjs Awareness.
 * Tự động loại bỏ client rỗng và gộp trùng theo userId (giữ bản mới nhất).
 */
export function extractAwarenessCollaborators(
  awareness: Awareness,
  options?: { includeLocal?: boolean },
): CollaboratorPresence[] {
  const includeLocal = options?.includeLocal ?? true;
  const states = awareness.getStates();
  const byUserId = new Map<string, CollaboratorPresence>();

  states.forEach((rawState, clientId) => {
    if (!includeLocal && clientId === awareness.clientID) {
      return;
    }

    if (!rawState || typeof rawState !== "object") {
      return;
    }

    const userField = (rawState as { user?: AwarenessUserState }).user;
    if (!userField || typeof userField !== "object") {
      return;
    }

    const userId =
      typeof userField.userId === "string" && userField.userId.trim()
        ? userField.userId.trim()
        : typeof userField.id === "string" && userField.id.trim()
          ? userField.id.trim()
          : "";

    const displayName =
      typeof userField.displayName === "string" && userField.displayName.trim()
        ? userField.displayName.trim()
        : typeof userField.name === "string" && userField.name.trim()
          ? userField.name.trim()
          : "";

    if (!userId && !displayName) {
      return;
    }

    const resolvedUserId = userId || `client-${clientId}`;
    const resolvedName = displayName || "Cộng tác viên";
    const avatarUrl =
      typeof userField.avatarUrl === "string" && userField.avatarUrl.trim()
        ? userField.avatarUrl
        : null;
    const color =
      typeof userField.color === "string" && userField.color.trim()
        ? userField.color
        : pickCollaboratorColor(resolvedUserId);
    const lastActiveAt =
      typeof userField.lastActiveAt === "number" &&
      Number.isFinite(userField.lastActiveAt)
        ? userField.lastActiveAt
        : 0;

    const existing = byUserId.get(resolvedUserId);
    if (!existing || lastActiveAt >= existing.lastActiveAt) {
      byUserId.set(resolvedUserId, {
        userId: resolvedUserId,
        displayName: resolvedName,
        avatarUrl,
        color,
        role: normalizeRole(userField.role),
        lastActiveAt,
      });
    }
  });

  return Array.from(byUserId.values()).sort((a, b) => {
    if (b.lastActiveAt !== a.lastActiveAt) {
      return b.lastActiveAt - a.lastActiveAt;
    }
    return a.displayName.localeCompare(b.displayName, "vi");
  });
}
