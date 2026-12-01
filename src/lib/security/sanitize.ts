import crypto from "node:crypto";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SAFE_URL_PROTOCOLS = new Set(["http:", "https:", "mailto:"]);

/**
 * Tạo token chia sẻ công khai an toàn (32 ký tự URL-safe base64url).
 */
export function generatePublicShareToken(): string {
  return crypto.randomBytes(24).toString("base64url");
}

/**
 * Kiểm tra định dạng UUID hợp lệ.
 */
export function isValidUuid(value: string | null | undefined): boolean {
  if (!value) return false;
  return UUID_REGEX.test(value.trim());
}

/**
 * Kiểm tra định dạng email cơ bản và chuẩn hóa chữ thường.
 */
export function normalizeEmail(email: string | null | undefined): string {
  return (email ?? "").trim().toLowerCase();
}

export function isValidEmail(email: string | null | undefined): boolean {
  const normalized = normalizeEmail(email);
  return normalized.length >= 3 && normalized.length <= 254 && EMAIL_REGEX.test(normalized);
}

/**
 * Làm sạch tên tệp đính kèm, ngăn chặn path traversal và ký tự điều khiển.
 */
export function sanitizeFileName(fileName: string | null | undefined): string {
  const raw = (fileName ?? "")
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .replace(/\.\.+/g, ".")
    .replace(/[/\\]+/g, "-")
    .replace(/[<>:"|?*]+/g, "")
    .replace(/\s+/g, " ")
    .trim();

  const stripped = raw.replace(/^\.+/, "").slice(0, 120).trim();
  return stripped.length > 0 ? stripped : "tep-dinh-kem";
}

/**
 * Làm sạch văn bản thuần: loại bỏ ký tự điều khiển nguy hiểm và giới hạn độ dài nếu cần.
 */
export function sanitizePlainText(
  input: string | null | undefined,
  maxLength?: number,
): string {
  const cleaned = (input ?? "")
    .replace(/\u0000/g, "")
    .replace(/[\u0001-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "")
    .trim();

  if (typeof maxLength === "number" && maxLength > 0 && cleaned.length > maxLength) {
    return cleaned.slice(0, maxLength);
  }
  return cleaned;
}

/**
 * Escape HTML entities để chèn chuỗi người dùng an toàn vào HTML email/template.
 */
export function escapeHtml(input: string | null | undefined): string {
  return (input ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Chỉ cho phép URL http/https/mailto hoặc đường dẫn tương đối nội bộ (chặn javascript:, data:).
 */
export function sanitizeExternalUrl(url: string | null | undefined): string | null {
  const trimmed = (url ?? "").trim();
  if (!trimmed) return null;

  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    if (SAFE_URL_PROTOCOLS.has(parsed.protocol)) {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}
