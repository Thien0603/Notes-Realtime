import { expect, test } from "@playwright/test";

test.describe("QuietDesk — Smoke Tests", () => {
  test("trang chủ hiển thị đúng thương hiệu và điều hướng cơ bản", async ({
    page,
  }) => {
    await page.goto("/");

    await expect(page).toHaveTitle(/QuietDesk/i);
    await expect(page.getByText("QuietDesk").first()).toBeVisible();
    await expect(
      page.getByRole("link", { name: /Đăng nhập/i }).first(),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: /Bắt đầu miễn phí/i }).first(),
    ).toBeVisible();
  });

  test("trang /login hiển thị form đăng nhập tiếng Việt", async ({ page }) => {
    await page.goto("/login");

    await expect(page.getByRole("heading", { name: /Đăng nhập/i })).toBeVisible();
    await expect(page.getByLabel(/Email/i)).toBeVisible();
    await expect(page.getByLabel(/Mật khẩu/i)).toBeVisible();
    await expect(
      page.getByRole("button", { name: /Đăng nhập/i }),
    ).toBeVisible();
  });

  test("trang /register hiển thị form đăng ký tài khoản", async ({ page }) => {
    await page.goto("/register");

    await expect(
      page.getByRole("heading", { name: /Tạo tài khoản|Đăng ký/i }),
    ).toBeVisible();
    await expect(page.getByLabel(/Email/i)).toBeVisible();
    await expect(
      page.getByRole("button", { name: /Đăng ký|Tạo tài khoản/i }),
    ).toBeVisible();
  });
});
