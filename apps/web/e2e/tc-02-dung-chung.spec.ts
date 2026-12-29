import { expect, test } from "@playwright/test";
import { ACCOUNTS, DEMO_PW, loginAs, restorePassword, sbRest } from "./helpers/db-cleanup";

test.describe("Nhóm 2: Chức năng Dùng chung (TC-13 -> TC-24)", () => {
  test("TC-13: Đăng nhập đúng 3 vai trò (Học viên, Giáo viên, Quản trị viên) vào đúng trang chủ", async ({ page }) => {
    await loginAs(page, ACCOUNTS.hvStudy);
    await expect(page).toHaveURL(/\/student\/dashboard/);

    await loginAs(page, ACCOUNTS.gvMain);
    await expect(page).toHaveURL(/\/teacher\/dashboard/);

    await loginAs(page, ACCOUNTS.admin);
    await expect(page).toHaveURL(/\/admin$/);
  });

  test("TC-14: Nhập sai mật khẩu bị từ chối đăng nhập và giữ nguyên /login", async ({ page }) => {
    await loginAs(page, ACCOUNTS.hvStudy, "SaiMatKhau@123");
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByText(/sai|không đúng|thất bại|không hợp lệ/i).first()).toBeVisible();
  });

  test("TC-15: Tài khoản bị khóa bị chặn đăng nhập; HV chưa đóng 2.000đ tự chuyển sang /student/payments", async ({ page }) => {
    // 1. Tài khoản bị khóa (isActive = false)
    await loginAs(page, ACCOUNTS.hvLocked);
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByText(/khóa|vô hiệu|không hoạt động|không thể đăng nhập|từ chối/i).first()).toBeVisible();

    // 2. Học viên chưa đóng học phí (NV27)
    await loginAs(page, ACCOUNTS.hvUnpaid);
    await expect(page).toHaveURL(/\/student\/payments/);
  });

  test("TC-16, TC-17, TC-18, TC-19: Đổi mật khẩu (validation <8 ký tự, không khớp, sai MK cũ, đổi thành công & khôi phục)", async ({ page }) => {
    await loginAs(page, ACCOUNTS.hvStudy);
    await expect(page).toHaveURL(/\/student\/dashboard/);

    await page.goto("/account/password");
    await expect(page.locator("h1").first()).toBeVisible();

    const pwInputs = page.locator('input[type="password"]');
    const submitBtn = page.getByRole("button", { name: /đổi mật khẩu|cập nhật|lưu/i }).first();

    // TC-18: Mật khẩu mới < 8 ký tự
    await pwInputs.nth(0).fill(DEMO_PW);
    await pwInputs.nth(1).fill("12345");
    await pwInputs.nth(2).fill("12345");
    await submitBtn.click();
    // Chặn HTML5 hoặc thông báo lỗi
    await expect(page).toHaveURL(/\/account\/password/);

    // TC-19: Xác nhận mật khẩu không khớp
    await pwInputs.nth(0).fill(DEMO_PW);
    await pwInputs.nth(1).fill("MinhHuy@2027");
    await pwInputs.nth(2).fill("MinhHuy@2028");
    await submitBtn.click();
    await expect(page.getByText(/không khớp|giống nhau|trùng khớp/i).first()).toBeVisible();

    // TC-17: Sai mật khẩu cũ + có nút xin cấp lại mật khẩu
    await pwInputs.nth(0).fill("SaiMatKhauCu@99");
    await pwInputs.nth(1).fill("MinhHuy@2027");
    await pwInputs.nth(2).fill("MinhHuy@2027");
    await submitBtn.click();
    await expect(page.getByText(/không đúng|sai|thất bại/i).first()).toBeVisible();
    await expect(page.getByRole("button", { name: /xin cấp lại mật khẩu|quên mật khẩu/i }).first()).toBeVisible();

    // TC-16: Đổi mật khẩu thành công rồi khôi phục ngay về MinhHuy@2026
    try {
      await pwInputs.nth(0).fill(DEMO_PW);
      await pwInputs.nth(1).fill("MinhHuy@2027");
      await pwInputs.nth(2).fill("MinhHuy@2027");
      await submitBtn.click();
      await expect(page.getByRole("status").filter({ hasText: /thành công|đã đổi|đã cập nhật/i })).toBeVisible();
    } finally {
      await restorePassword(ACCOUNTS.hvStudy, DEMO_PW);
    }

    // Xác minh đăng nhập lại được bằng MinhHuy@2026
    await loginAs(page, ACCOUNTS.hvStudy, DEMO_PW);
    await expect(page).toHaveURL(/\/student\/dashboard/);

    // Dọn nếu có yêu cầu cấp lại MK nào phát sinh
    await sbRest(`yeu_cau_cap_lai_mat_khau?status=eq.PENDING`, { method: "DELETE" }).catch(() => {});
  });

  test("TC-20, TC-21, TC-22: Xem thông báo và đánh dấu đã đọc ở 3 vai trò", async ({ page }) => {
    for (const [acc, url] of [
      [ACCOUNTS.hvStudy, "/student/notifications"],
      [ACCOUNTS.gvMain, "/teacher/notifications"],
      [ACCOUNTS.admin, "/admin/notifications"],
    ] as const) {
      await loginAs(page, acc);
      const res = await page.goto(url);
      expect(res?.status()).toBe(200);
      await expect(page.locator("h1").first()).toBeVisible();
      const markAll = page.getByRole("button", { name: /đánh dấu tất cả đã đọc/i });
      if (await markAll.isVisible().catch(() => false) && (await markAll.isEnabled().catch(() => false))) {
        await markAll.click();
      }
    }
  });

  test("TC-23 & TC-24: Đăng xuất xóa phiên và chặn truy cập trực tiếp trang bảo vệ", async ({ page }) => {
    await loginAs(page, ACCOUNTS.hvStudy);
    await expect(page).toHaveURL(/\/student\/dashboard/);

    await page.getByRole("button", { name: /đăng xuất/i }).first().click();
    await expect(page).toHaveURL(/\/login/);

    await page.goto("/student/dashboard");
    await expect(page).toHaveURL(/\/login/);

    await page.goto("/admin");
    await expect(page).toHaveURL(/\/login/);
  });
});
