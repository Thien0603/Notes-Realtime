import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import type { NextResponse } from "next/server";
import type { NoteLockSession } from "@/types/notes";

export const NOTE_UNLOCK_COOKIE_NAME = "tdtu_note_unlock";
export const NOTE_UNLOCK_TTL_SECONDS = 60 * 60 * 12; // 12 giờ
const BCRYPT_ROUNDS = 10;
const MAX_STORED_UNLOCKS = 20;

interface UnlockTokenPayload {
  v: 1;
  uid: string;
  /** Map noteId -> expiresAt (Unix ms) */
  notes: Record<string, number>;
  iat: number;
}

export interface VerifyUnlockTokenResult {
  valid: boolean;
  reason?: string;
  session?: NoteLockSession;
}

const globalForSecret = globalThis as typeof globalThis & {
  __tdtuNoteLockFallbackSecret?: string;
  __tdtuNoteLockWarned?: boolean;
};

/**
 * Lấy secret ký cookie mở khóa ghi chú.
 * - Production: bắt buộc cấu hình NOTE_LOCK_JWT_SECRET (>= 16 ký tự).
 * - Development / Test: dùng fallback ổn định theo tiến trình và cảnh báo nhẹ 1 lần.
 */
export function getNoteLockSecret(
  envSource: Record<string, string | undefined> = process.env,
): string {
  const configured = envSource.NOTE_LOCK_JWT_SECRET?.trim();
  if (configured && configured.length >= 16) {
    return configured;
  }

  const nodeEnv = envSource.NODE_ENV ?? process.env.NODE_ENV;
  if (nodeEnv === "production") {
    throw new Error(
      "Thiếu NOTE_LOCK_JWT_SECRET (>= 16 ký tự) trong môi trường production.",
    );
  }

  if (!globalForSecret.__tdtuNoteLockFallbackSecret) {
    globalForSecret.__tdtuNoteLockFallbackSecret = crypto
      .randomBytes(32)
      .toString("hex");
  }

  if (!globalForSecret.__tdtuNoteLockWarned) {
    globalForSecret.__tdtuNoteLockWarned = true;
    console.warn(
      "[QuietDesk] NOTE_LOCK_JWT_SECRET chưa được cấu hình hoặc quá ngắn — đang dùng khóa tạm theo tiến trình cho môi trường dev/test.",
    );
  }

  return globalForSecret.__tdtuNoteLockFallbackSecret;
}

/**
 * Tạo tên kênh Supabase Realtime duy nhất và không thể đoán trước cho ghi chú.
 * Chỉ được cấp trên Server sau khi đã xác thực quyền truy cập và mở khóa mật khẩu.
 */
export function deriveNoteChannelTopic(
  noteId: string,
  envSource: Record<string, string | undefined> = process.env,
): string {
  const secret =
    envSource.SUPABASE_SERVICE_ROLE_KEY?.trim() || getNoteLockSecret(envSource);
  const sig = crypto
    .createHmac("sha256", secret)
    .update(`realtime-room:${noteId}`)
    .digest("hex")
    .slice(0, 24);
  return `note:${noteId}:${sig}`;
}

/**
 * Băm mật khẩu khóa ghi chú bằng bcryptjs.
 */
export async function hashNotePassword(password: string): Promise<string> {
  if (!password || password.length < 4) {
    throw new Error("Mật khẩu ghi chú phải có ít nhất 4 ký tự.");
  }
  if (password.length > 128) {
    throw new Error("Mật khẩu ghi chú không được vượt quá 128 ký tự.");
  }
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}

/**
 * Đối chiếu mật khẩu nhập vào với password_hash của ghi chú.
 */
export async function verifyNotePassword(
  password: string,
  hash: string | null | undefined,
): Promise<boolean> {
  if (!password || !hash) return false;
  try {
    return await bcrypt.compare(password, hash);
  } catch {
    return false;
  }
}

function createHmacSignature(payloadB64: string, secret: string): string {
  return crypto
    .createHmac("sha256", secret)
    .update(payloadB64)
    .digest("base64url");
}

function safeParsePayload(
  token: string | undefined | null,
  secret: string,
): UnlockTokenPayload | null {
  if (!token || typeof token !== "string") return null;

  const dotIndex = token.indexOf(".");
  if (dotIndex <= 0 || dotIndex !== token.lastIndexOf(".")) {
    return null;
  }

  const payloadB64 = token.slice(0, dotIndex);
  const signatureB64 = token.slice(dotIndex + 1);
  if (!payloadB64 || !signatureB64) return null;

  const expectedSig = createHmacSignature(payloadB64, secret);
  const actualBuf = Buffer.from(signatureB64, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");

  if (
    actualBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(actualBuf, expectedBuf)
  ) {
    return null;
  }

  try {
    const decoded = Buffer.from(payloadB64, "base64url").toString("utf8");
    const parsed = JSON.parse(decoded) as Partial<UnlockTokenPayload>;
    if (
      parsed.v !== 1 ||
      typeof parsed.uid !== "string" ||
      !parsed.notes ||
      typeof parsed.notes !== "object" ||
      typeof parsed.iat !== "number"
    ) {
      return null;
    }
    return parsed as UnlockTokenPayload;
  } catch {
    return null;
  }
}

function pruneAndCapGrants(
  notes: Record<string, number>,
  nowMs: number,
): Record<string, number> {
  const activeEntries = Object.entries(notes)
    .filter(([, exp]) => typeof exp === "number" && Number.isFinite(exp) && exp > nowMs)
    .sort((a, b) => b[1] - a[1])
    .slice(0, MAX_STORED_UNLOCKS);

  return Object.fromEntries(activeEntries);
}

/**
 * Ký token mở khóa cho cặp (noteId, userId), giữ lại các note đã mở trước đó của cùng user.
 */
export function signNoteUnlockToken(
  noteId: string,
  userId: string,
  options?: {
    ttlSeconds?: number;
    nowMs?: number;
    existingToken?: string | null;
    envSource?: Record<string, string | undefined>;
  },
): string {
  const nowMs = options?.nowMs ?? Date.now();
  const ttlSeconds = options?.ttlSeconds ?? NOTE_UNLOCK_TTL_SECONDS;
  const secret = getNoteLockSecret(options?.envSource);

  let existingNotes: Record<string, number> = {};
  if (options?.existingToken) {
    const parsed = safeParsePayload(options.existingToken, secret);
    if (parsed && parsed.uid === userId) {
      existingNotes = pruneAndCapGrants(parsed.notes, nowMs);
    }
  }

  const expiresAt = nowMs + ttlSeconds * 1000;
  const mergedNotes = pruneAndCapGrants(
    {
      ...existingNotes,
      [noteId]: expiresAt,
    },
    nowMs,
  );

  const payload: UnlockTokenPayload = {
    v: 1,
    uid: userId,
    notes: mergedNotes,
    iat: nowMs,
  };

  const payloadB64 = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url",
  );
  const signature = createHmacSignature(payloadB64, secret);
  return `${payloadB64}.${signature}`;
}

/**
 * Xác thực token mở khóa cho đúng noteId và userId, kiểm tra chữ ký và hạn sử dụng.
 */
export function verifyNoteUnlockToken(
  token: string | undefined | null,
  noteId: string,
  userId: string,
  options?: {
    nowMs?: number;
    envSource?: Record<string, string | undefined>;
  },
): VerifyUnlockTokenResult {
  if (!token) {
    return { valid: false, reason: "Thiếu cookie mở khóa." };
  }

  const secret = getNoteLockSecret(options?.envSource);
  const payload = safeParsePayload(token, secret);
  if (!payload) {
    return { valid: false, reason: "Cookie mở khóa không hợp lệ hoặc đã bị chỉnh sửa." };
  }

  if (payload.uid !== userId) {
    return { valid: false, reason: "Cookie mở khóa không thuộc về người dùng hiện tại." };
  }

  const expiresAt = payload.notes[noteId];
  if (typeof expiresAt !== "number" || !Number.isFinite(expiresAt)) {
    return { valid: false, reason: "Ghi chú này chưa được mở khóa trong phiên hiện tại." };
  }

  const nowMs = options?.nowMs ?? Date.now();
  if (nowMs >= expiresAt) {
    return { valid: false, reason: "Phiên mở khóa ghi chú đã hết hạn." };
  }

  return {
    valid: true,
    session: {
      noteId,
      userId,
      unlockedAt: payload.iat,
      expiresAt,
    },
  };
}

/**
 * Gỡ một noteId khỏi token hiện có; trả về null nếu không còn ghi chú nào đang mở khóa.
 */
export function revokeNoteFromUnlockToken(
  token: string | undefined | null,
  noteId: string,
  userId: string,
  options?: {
    nowMs?: number;
    envSource?: Record<string, string | undefined>;
  },
): string | null {
  if (!token) return null;
  const secret = getNoteLockSecret(options?.envSource);
  const payload = safeParsePayload(token, secret);
  if (!payload || payload.uid !== userId) return null;

  const nowMs = options?.nowMs ?? Date.now();
  const remaining = { ...payload.notes };
  delete remaining[noteId];

  const active = pruneAndCapGrants(remaining, nowMs);
  if (Object.keys(active).length === 0) {
    return null;
  }

  const nextPayload: UnlockTokenPayload = {
    v: 1,
    uid: userId,
    notes: active,
    iat: payload.iat,
  };
  const payloadB64 = Buffer.from(JSON.stringify(nextPayload), "utf8").toString(
    "base64url",
  );
  const signature = createHmacSignature(payloadB64, secret);
  return `${payloadB64}.${signature}`;
}

/**
 * Kiểm tra xem request hiện tại (Server Component hoặc Route Handler) đã mở khóa noteId cho userId chưa.
 */
export async function isNoteUnlockedForRequest(
  noteId: string,
  userId: string,
): Promise<boolean> {
  if (!noteId || !userId) return false;
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(NOTE_UNLOCK_COOKIE_NAME)?.value;
    const result = verifyNoteUnlockToken(token, noteId, userId);
    return result.valid;
  } catch {
    return false;
  }
}

/**
 * Gắn HTTP-only unlock cookie vào NextResponse.
 */
export function setNoteUnlockCookie(
  response: NextResponse,
  noteId: string,
  userId: string,
  existingToken?: string | null,
): void {
  const token = signNoteUnlockToken(noteId, userId, { existingToken });
  response.cookies.set(NOTE_UNLOCK_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: NOTE_UNLOCK_TTL_SECONDS,
  });
}

/**
 * Xóa hoặc cập nhật lại HTTP-only unlock cookie khi chủ sở hữu gỡ khóa ghi chú.
 */
export function clearNoteUnlockCookie(
  response: NextResponse,
  noteId?: string,
  userId?: string,
  existingToken?: string | null,
): void {
  if (noteId && userId && existingToken) {
    const nextToken = revokeNoteFromUnlockToken(existingToken, noteId, userId);
    if (nextToken) {
      response.cookies.set(NOTE_UNLOCK_COOKIE_NAME, nextToken, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: NOTE_UNLOCK_TTL_SECONDS,
      });
      return;
    }
  }

  response.cookies.set(NOTE_UNLOCK_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}
