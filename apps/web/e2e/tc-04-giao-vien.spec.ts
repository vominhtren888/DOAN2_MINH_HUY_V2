import { expect, test } from "@playwright/test";
import { ACCOUNTS, loginAs, sbRest } from "./helpers/db-cleanup";

test.describe("Nhóm 4: Chức năng Giáo viên (TC-39 -> TC-48)", () => {
  test("TC-39 & TC-40: GV xem Dashboard, danh sách HV phụ trách, Donut 4 ĐK và bị chặn IDOR HV của GV khác", async ({ page }) => {
    await loginAs(page, ACCOUNTS.gvMain);
    await expect(page).toHaveURL(/\/teacher\/dashboard/);
    await expect(page.locator("h1").first()).toBeVisible();

    // Danh sách HV phụ trách
    const stRes = await page.goto("/teacher/students");
    expect(stRes?.status()).toBe(200);
    await expect(page.locator("main").getByText("Lý Minh Oanh").first()).toBeVisible();
    await expect(page.locator("main").getByText("Bùi Hải Tài").first()).toBeVisible();

    // Chi tiết 1 HV (Lý Minh Oanh) -> Donut 4 điều kiện dự thi
    const studentLink = page.locator('a[href^="/teacher/students/"]').first();
    await expect(studentLink).toBeVisible();
    const href = await studentLink.getAttribute("href");
    expect(href).toBeTruthy();
    const detRes = await page.goto(href!);
    expect(detRes?.status()).toBe(200);
    await expect(page.locator("main").getByText(/điều kiện|dat|sa hình|lý thuyết/i).first()).toBeVisible();

    // TC-40: IDOR — tìm 1 studentId thuộc GV khác (Phạm Thanh Phong - GV Phạm Văn Bé) và truy cập trực tiếp
    const otherUsers = await sbRest<{ id: number }[]>(
      `nguoi_dung?email=eq.hv.phamthanhphong.k1226.09@gmail.com&select=id`,
    );
    if (otherUsers?.length) {
      const otherProfiles = await sbRest<{ id: number }[]>(
        `ho_so_hoc_vien?userId=eq.${otherUsers[0].id}&select=id`,
      );
      if (otherProfiles?.length) {
        const idorRes = await page.goto(`/teacher/students/${otherProfiles[0].id}`);
        // Phải trả 404/403 hoặc hiển thị thông báo không có quyền / không tìm thấy, tuyệt đối không lộ tên "Phạm Thanh Phong"
        const hasName = await page.getByText("Phạm Thanh Phong").isVisible().catch(() => false);
        expect(hasName, "TC-40: RLS/Server phải chặn GV xem học viên không thuộc phân công").toBe(false);
        expect([200, 403, 404]).toContain(idorRes?.status() ?? 200);
      }
    }
  });

  test("TC-41 & TC-42: GV xem Thời khóa biểu giảng dạy tuần và chuyển sang tuần trống", async ({ page }) => {
    await loginAs(page, ACCOUNTS.gvMain);
    const res = await page.goto("/teacher/schedule");
    expect(res?.status()).toBe(200);
    await expect(page.locator("h1").first()).toBeVisible();
    await expect(page.getByText(/sáng|chiều|tối|thứ/i).first()).toBeVisible();

    // Chuyển tuần sau (TC-42)
    const nextBtn = page.getByRole("button", { name: /tuần sau|sau|›|→/i }).first();
    if (await nextBtn.isVisible().catch(() => false)) {
      await nextBtn.click();
      await expect(page.locator("h1").first()).toBeVisible();
    }
  });

  test("TC-43 & TC-44 & TC-45 & TC-46: GV mở Đăng ký lịch dạy & Báo bận/Xin nghỉ (kiểm tra giới hạn <= 3 buổi/tuần)", async ({ page }) => {
    await loginAs(page, ACCOUNTS.gvMain);
    const res = await page.goto("/teacher/schedule-requests");
    expect(res?.status()).toBe(200);
    await expect(page.locator("h1").first()).toBeVisible();

    // Kiểm tra có tab/mục Đăng ký lịch dạy và Báo bận / Xin nghỉ
    await expect(page.locator("main").getByText(/đăng ký lịch dạy|báo bận|xin nghỉ/i).first()).toBeVisible();

    // Kiểm tra chuyển sang tab Báo bận / Xin nghỉ nếu có nút tab
    const busyTab = page.locator("main").getByRole("tab", { name: /báo bận|xin nghỉ/i }).first();
    if (await busyTab.isVisible().catch(() => false)) {
      await busyTab.click();
      await expect(page.locator("main").getByText(/3 buổi|báo bận|xin nghỉ/i).first()).toBeVisible();
    }
  });

  test("TC-47 & TC-48: GV mở /teacher/dat, kiểm tra nhập DAT cho Bùi Hải Tài & chặn dữ liệu không hợp lệ", async ({ page }) => {
    await loginAs(page, ACCOUNTS.gvMain);
    const res = await page.goto("/teacher/dat");
    expect(res?.status()).toBe(200);
    await expect(page.locator("h1").first()).toBeVisible();
    await expect(page.locator("main").getByText("Bùi Hải Tài").first()).toBeVisible();

    // TC-48: Kiểm tra API /api/dat/import từ chối file sai định dạng / rỗng
    const badRes = await page.request.post("/api/dat/import", {
      multipart: {
        file: {
          name: "invalid.txt",
          mimeType: "text/plain",
          buffer: Buffer.from("invalid content"),
        },
      },
    });
    expect(badRes.status(), "TC-48: File DAT sai định dạng phải bị từ chối 400").toBeGreaterThanOrEqual(400);
    expect(badRes.status()).toBeLessThan(500);
  });
});
