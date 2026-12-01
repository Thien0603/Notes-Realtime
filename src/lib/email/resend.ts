import { isResendConfigured } from "@/lib/env";
import { escapeHtml } from "@/lib/security/sanitize";
import type { ShareRole } from "@/types/notes";

export interface SendShareEmailParams {
  toEmail: string;
  noteId: string;
  noteTitle: string;
  role: ShareRole;
  inviterName: string;
  inviterEmail?: string;
  appUrl?: string;
  envSource?: Record<string, string | undefined>;
}

export interface SendShareEmailResult {
  sent: boolean;
  skipped: boolean;
  reason?: string;
  id?: string;
}

const RESEND_ENDPOINT = "https://api.resend.com/emails";

function buildShareEmailHtml(params: {
  noteTitle: string;
  inviterName: string;
  inviterEmail?: string;
  roleLabel: string;
  noteUrl: string;
}): string {
  const safeTitle = escapeHtml(params.noteTitle || "Ghi chú chưa có tên");
  const safeInviter = escapeHtml(params.inviterName || "Một thành viên");
  const safeInviterEmail = params.inviterEmail
    ? ` (${escapeHtml(params.inviterEmail)})`
    : "";
  const safeRole = escapeHtml(params.roleLabel);
  const safeUrl = escapeHtml(params.noteUrl);

  return `<!DOCTYPE html>
<html lang="vi">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Lời mời cộng tác ghi chú — QuietDesk</title>
  </head>
  <body style="margin:0;padding:24px;background-color:#FAF9F6;color:#18181B;font-family:'Be Vietnam Pro',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;margin:0 auto;background-color:#FFFFFF;border:1px solid #E4E2DC;border-radius:14px;">
      <tr>
        <td style="padding:28px 32px;">
          <p style="margin:0 0 16px;font-size:13px;font-weight:600;color:#2554C7;letter-spacing:0.02em;">
            QUIETDESK
          </p>
          <h1 style="margin:0 0 12px;font-size:20px;line-height:1.35;font-weight:700;color:#18181B;">
            Bạn được mời cộng tác một tài liệu
          </h1>
          <p style="margin:0 0 20px;font-size:15px;line-height:1.65;color:#52525B;">
            <strong style="color:#18181B;">${safeInviter}</strong>${safeInviterEmail} đã chia sẻ tài liệu
            <strong style="color:#18181B;">"${safeTitle}"</strong> với quyền
            <strong style="color:#2554C7;">${safeRole}</strong>.
          </p>
          <table role="presentation" cellspacing="0" cellpadding="0" style="margin:0 0 24px;">
            <tr>
              <td style="border-radius:6px;background-color:#2554C7;">
                <a href="${safeUrl}" style="display:inline-block;padding:11px 20px;font-size:14px;font-weight:600;color:#FFFFFF;text-decoration:none;">
                  Mở tài liệu trong QuietDesk
                </a>
              </td>
            </tr>
          </table>
          <p style="margin:0;padding-top:16px;border-top:1px solid #E4E2DC;font-size:12px;line-height:1.5;color:#71717A;">
            Nếu nút không hoạt động, hãy sao chép đường dẫn sau vào trình duyệt:<br />
            <span style="color:#2554C7;word-break:break-all;">${safeUrl}</span>
          </p>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

/**
 * Gửi email thông báo chia sẻ ghi chú qua Resend (tùy chọn).
 * Nếu thiếu RESEND_API_KEY, trả về { sent: false, skipped: true } mà không throw error.
 */
export async function sendShareNotificationEmail(
  params: SendShareEmailParams,
): Promise<SendShareEmailResult> {
  const envSource = params.envSource ?? process.env;

  if (!isResendConfigured(envSource)) {
    return {
      sent: false,
      skipped: true,
      reason: "RESEND_API_KEY chưa được cấu hình",
    };
  }

  const apiKey = envSource.RESEND_API_KEY?.trim();
  if (!apiKey) {
    return {
      sent: false,
      skipped: true,
      reason: "RESEND_API_KEY chưa được cấu hình",
    };
  }

  const fromEmail =
    envSource.EMAIL_FROM?.trim() || "QuietDesk <onboarding@resend.dev>";
  const baseUrl = (
    params.appUrl ??
    envSource.NEXT_PUBLIC_APP_URL?.trim() ??
    "http://localhost:3000"
  ).replace(/\/+$/, "");

  const noteUrl = `${baseUrl}/notes/${encodeURIComponent(params.noteId)}`;
  const roleLabel =
    params.role === "editor" ? "Chỉnh sửa (Editor)" : "Chỉ xem (Viewer)";
  const cleanTitle = params.noteTitle.trim() || "Ghi chú chưa có tên";

  const subject = `[QuietDesk] ${params.inviterName} đã chia sẻ "${cleanTitle}" với bạn`;
  const html = buildShareEmailHtml({
    noteTitle: cleanTitle,
    inviterName: params.inviterName,
    inviterEmail: params.inviterEmail,
    roleLabel,
    noteUrl,
  });
  const text = `${params.inviterName} đã chia sẻ ghi chú "${cleanTitle}" với quyền ${roleLabel}.\nMở ghi chú tại: ${noteUrl}`;

  try {
    const response = await fetch(RESEND_ENDPOINT, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [params.toEmail],
        subject,
        html,
        text,
      }),
    });

    if (!response.ok) {
      const errorBody = await response.text().catch(() => "");
      console.warn(
        `[QuietDesk] Resend trả về mã ${response.status}: ${errorBody.slice(0, 200)}`,
      );
      return {
        sent: false,
        skipped: false,
        reason: `Resend API lỗi (${response.status}). Quyền chia sẻ vẫn đã được lưu.`,
      };
    }

    const data = (await response.json().catch(() => ({}))) as { id?: string };
    return {
      sent: true,
      skipped: false,
      id: data.id,
    };
  } catch (error) {
    console.warn("[QuietDesk] Không thể kết nối Resend API:", error);
    return {
      sent: false,
      skipped: false,
      reason: "Không thể kết nối máy chủ gửi email. Quyền chia sẻ vẫn đã được lưu.",
    };
  }
}
