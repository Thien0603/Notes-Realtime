import { afterEach, describe, expect, it, vi } from "vitest";
import { sendShareNotificationEmail } from "@/lib/email/resend";
import {
  getNoteLockSecret,
  hashNotePassword,
  revokeNoteFromUnlockToken,
  signNoteUnlockToken,
  verifyNotePassword,
  verifyNoteUnlockToken,
} from "@/lib/security/note-lock";
import {
  escapeHtml,
  generatePublicShareToken,
  isValidEmail,
  isValidUuid,
  sanitizeExternalUrl,
  sanitizeFileName,
  sanitizePlainText,
} from "@/lib/security/sanitize";

describe("Gói 5 — Bảo mật Khóa Ghi Chú, Cookie HMAC, Resend Fallback & Sanitize", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  describe("Băm & đối chiếu mật khẩu ghi chú (bcryptjs)", () => {
    it("băm mật khẩu an toàn và xác thực đúng/sai chính xác", async () => {
      const hash = await hashNotePassword("quietdesk-secret-2026");
      expect(hash).not.toBe("quietdesk-secret-2026");
      expect(hash.startsWith("$2")).toBe(true);

      expect(await verifyNotePassword("quietdesk-secret-2026", hash)).toBe(true);
      expect(await verifyNotePassword("wrong-password", hash)).toBe(false);
      expect(await verifyNotePassword("", hash)).toBe(false);
      expect(await verifyNotePassword("quietdesk-secret-2026", null)).toBe(false);
    });

    it("từ chối mật khẩu quá ngắn hoặc quá dài", async () => {
      await expect(hashNotePassword("123")).rejects.toThrow();
      await expect(hashNotePassword("a".repeat(129))).rejects.toThrow();
    });
  });

  describe("Ký & xác thực cookie mở khóa HMAC-SHA256", () => {
    const testEnv = {
      NODE_ENV: "test",
      NOTE_LOCK_JWT_SECRET: "test-secret-key-at-least-32-chars-long",
    };
    const noteIdA = "11111111-1111-4111-8111-111111111111";
    const noteIdB = "22222222-2222-4222-8222-222222222222";
    const userId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
    const otherUserId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

    it("ký và xác thực hợp lệ cho đúng cặp (noteId, userId)", () => {
      const nowMs = 1_700_000_000_000;
      const token = signNoteUnlockToken(noteIdA, userId, {
        nowMs,
        ttlSeconds: 3600,
        envSource: testEnv,
      });

      const validResult = verifyNoteUnlockToken(token, noteIdA, userId, {
        nowMs: nowMs + 1000,
        envSource: testEnv,
      });
      expect(validResult.valid).toBe(true);
      expect(validResult.session?.noteId).toBe(noteIdA);
      expect(validResult.session?.userId).toBe(userId);

      // Sai noteId hoặc sai userId đều phải bị từ chối
      expect(
        verifyNoteUnlockToken(token, noteIdB, userId, {
          nowMs: nowMs + 1000,
          envSource: testEnv,
        }).valid,
      ).toBe(false);

      expect(
        verifyNoteUnlockToken(token, noteIdA, otherUserId, {
          nowMs: nowMs + 1000,
          envSource: testEnv,
        }).valid,
      ).toBe(false);
    });

    it("từ chối token khi hết hạn hoặc bị giả mạo payload/chữ ký", () => {
      const nowMs = 1_700_000_000_000;
      const token = signNoteUnlockToken(noteIdA, userId, {
        nowMs,
        ttlSeconds: 60,
        envSource: testEnv,
      });

      // Hết hạn sau 60s
      const expired = verifyNoteUnlockToken(token, noteIdA, userId, {
        nowMs: nowMs + 60_001,
        envSource: testEnv,
      });
      expect(expired.valid).toBe(false);

      // Tamper detection: sửa 1 ký tự trong payload
      const [payloadPart, sigPart] = token.split(".");
      const tamperedPayload =
        payloadPart!.slice(0, -1) + (payloadPart!.endsWith("a") ? "b" : "a");
      const tamperedToken = `${tamperedPayload}.${sigPart}`;

      expect(
        verifyNoteUnlockToken(tamperedToken, noteIdA, userId, {
          nowMs: nowMs + 1000,
          envSource: testEnv,
        }).valid,
      ).toBe(false);

      // Tamper detection: sửa chữ ký
      const badSigToken = `${payloadPart}.invalidSignature123`;
      expect(
        verifyNoteUnlockToken(badSigToken, noteIdA, userId, {
          nowMs: nowMs + 1000,
          envSource: testEnv,
        }).valid,
      ).toBe(false);
    });

    it("hỗ trợ mở nhiều ghi chú cùng phiên và thu hồi riêng từng ghi chú", () => {
      const nowMs = 1_700_000_000_000;
      const token1 = signNoteUnlockToken(noteIdA, userId, {
        nowMs,
        ttlSeconds: 3600,
        envSource: testEnv,
      });
      const token2 = signNoteUnlockToken(noteIdB, userId, {
        nowMs: nowMs + 500,
        ttlSeconds: 3600,
        existingToken: token1,
        envSource: testEnv,
      });

      expect(
        verifyNoteUnlockToken(token2, noteIdA, userId, {
          nowMs: nowMs + 1000,
          envSource: testEnv,
        }).valid,
      ).toBe(true);
      expect(
        verifyNoteUnlockToken(token2, noteIdB, userId, {
          nowMs: nowMs + 1000,
          envSource: testEnv,
        }).valid,
      ).toBe(true);

      const revokedA = revokeNoteFromUnlockToken(token2, noteIdA, userId, {
        nowMs: nowMs + 1500,
        envSource: testEnv,
      });
      expect(revokedA).not.toBeNull();
      expect(
        verifyNoteUnlockToken(revokedA, noteIdA, userId, {
          nowMs: nowMs + 2000,
          envSource: testEnv,
        }).valid,
      ).toBe(false);
      expect(
        verifyNoteUnlockToken(revokedA, noteIdB, userId, {
          nowMs: nowMs + 2000,
          envSource: testEnv,
        }).valid,
      ).toBe(true);
    });

    it("dùng fallback dev secret ổn định khi thiếu NOTE_LOCK_JWT_SECRET ở dev/test nhưng chặn ở production", () => {
      const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
      const devSecret1 = getNoteLockSecret({ NODE_ENV: "development" });
      const devSecret2 = getNoteLockSecret({ NODE_ENV: "test" });

      expect(devSecret1.length).toBeGreaterThanOrEqual(32);
      expect(devSecret1).toBe(devSecret2);
      expect(warnSpy).toHaveBeenCalledTimes(1);

      expect(() => getNoteLockSecret({ NODE_ENV: "production" })).toThrow();
    });
  });

  describe("Resend email notification (tùy chọn, graceful fallback)", () => {
    it("trả về skipped=true và không throw error khi thiếu RESEND_API_KEY", async () => {
      const fetchSpy = vi.fn();
      vi.stubGlobal("fetch", fetchSpy);

      const result = await sendShareNotificationEmail({
        toEmail: "colleague@company.com",
        noteId: "11111111-1111-4111-8111-111111111111",
        noteTitle: "Tài liệu Kiến trúc Hệ thống",
        role: "editor",
        inviterName: "Phạm Đức Thiên",
        envSource: {
          NEXT_PUBLIC_APP_URL: "http://localhost:3000",
          RESEND_API_KEY: "",
        },
      });

      expect(result).toEqual({
        sent: false,
        skipped: true,
        reason: "RESEND_API_KEY chưa được cấu hình",
      });
      expect(fetchSpy).not.toHaveBeenCalled();
    });

    it("gửi email qua Resend API khi có RESEND_API_KEY và escape HTML chống XSS", async () => {
      const fetchMock = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ id: "email_123" }),
      });
      vi.stubGlobal("fetch", fetchMock);

      const result = await sendShareNotificationEmail({
        toEmail: "colleague@company.com",
        noteId: "11111111-1111-4111-8111-111111111111",
        noteTitle: '<script>alert("xss")</script> Tài liệu dự án',
        role: "viewer",
        inviterName: 'Minh <img onerror="x">',
        envSource: {
          NEXT_PUBLIC_APP_URL: "https://quietdesk.vercel.app",
          RESEND_API_KEY: "re_test_key_123",
          EMAIL_FROM: "QuietDesk <noreply@quietdesk.test>",
        },
      });

      expect(result).toEqual({
        sent: true,
        skipped: false,
        id: "email_123",
      });
      expect(fetchMock).toHaveBeenCalledTimes(1);

      const [endpoint, init] = fetchMock.mock.calls[0] as [string, RequestInit];
      expect(endpoint).toBe("https://api.resend.com/emails");
      expect(init.method).toBe("POST");

      const payload = JSON.parse(String(init.body)) as { html: string };
      expect(payload.html).not.toContain("<script>");
      expect(payload.html).toContain("&lt;script&gt;");
      expect(payload.html).not.toContain("<img");
    });
  });

  describe("Sanitize & Token generator", () => {
    it("tạo public share token URL-safe dài 32 ký tự và không trùng lặp", () => {
      const t1 = generatePublicShareToken();
      const t2 = generatePublicShareToken();
      expect(t1).toMatch(/^[A-Za-z0-9_-]{32}$/);
      expect(t2).toMatch(/^[A-Za-z0-9_-]{32}$/);
      expect(t1).not.toBe(t2);
    });

    it("làm sạch tên file, URL nguy hiểm và kiểm tra định dạng UUID/Email", () => {
      expect(sanitizeFileName("../../etc/passwd\u0000.txt")).toBe(
        "-.-etc-passwd.txt",
      );
      expect(sanitizeFileName("   ")).toBe("tep-dinh-kem");

      expect(sanitizeExternalUrl("javascript:alert(1)")).toBeNull();
      expect(sanitizeExternalUrl("data:text/html,<script>1</script>")).toBeNull();
      expect(sanitizeExternalUrl("//evil.com/phish")).toBeNull();
      expect(sanitizeExternalUrl("https://quietdesk.app/docs")).toBe(
        "https://quietdesk.app/docs",
      );
      expect(sanitizeExternalUrl("/notes/123")).toBe("/notes/123");

      expect(escapeHtml(`<b>"test"</b>`)).toBe("&lt;b&gt;&quot;test&quot;&lt;/b&gt;");
      expect(sanitizePlainText("  Xin\u0000 chào  ", 8)).toBe("Xin chào");

      expect(isValidUuid("11111111-1111-4111-8111-111111111111")).toBe(true);
      expect(isValidUuid("not-a-uuid")).toBe(false);
      expect(isValidEmail("User@Company.com")).toBe(true);
      expect(isValidEmail("bad-email")).toBe(false);
    });
  });
});
