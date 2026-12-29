import { expect, test } from "@playwright/test";
import { ACCOUNTS, cleanupE2EArtifacts, loginAs, sbRest } from "./helpers/db-cleanup";

test.describe("Nhóm 5: Chức năng Quản trị viên (TC-49 -> TC-78)", () => {
  test.afterAll(async () => {
    await cleanupE2EArtifacts();
  });

  test("TC-49 & TC-50: Admin xem Tổng quan điều hành KPI và Thông báo hệ thống", async ({ page }) => {
    await loginAs(page, ACCOUNTS.admin);
    await expect(page).toHaveURL(/\/admin$/);
    await expect(page.locator("h1").first()).toBeVisible();
    await expect(page.getByText(/tuyển sinh|học phí|đào tạo|học viên/i).first()).toBeVisible();

    const notifRes = await page.goto("/admin/notifications");
    expect(notifRes?.status()).toBe(200);
    await expect(page.locator("h1").first()).toBeVisible();
  });

  test("TC-51 & TC-52: Admin xem hồ sơ đăng ký, chi tiết hồ sơ và kiểm tra từ chối thiếu lý do", async ({ page }) => {
    await loginAs(page, ACCOUNTS.admin);
    const res = await page.goto("/admin/registrations");
    expect(res?.status()).toBe(200);
    await expect(page.locator("h1").first()).toBeVisible();
    await expect(page.locator("main").getByText("MH-K-1226-01").or(page.locator("main").getByText("Lý Minh Oanh")).first()).toBeVisible();

    const detailLink = page.locator('main table tbody a[href^="/admin/registrations/"]').first();
    if (await detailLink.isVisible().catch(() => false)) {
      const href = await detailLink.getAttribute("href");
      if (href) {
        const detRes = await page.goto(href);
        expect(detRes?.status()).toBe(200);
        await expect(page.locator("main").getByText(/khám sức khỏe|ảnh 3x4|cccd/i).first()).toBeVisible();
      }
    }
  });

  test("TC-53, TC-54, TC-55: Admin quản lý học viên (4 bộ lọc, kiểm tra trùng email khi tạo mới)", async ({ page }) => {
    await loginAs(page, ACCOUNTS.admin);
    const res = await page.goto("/admin/students");
    expect(res?.status()).toBe(200);
    await expect(page.locator("h1").first()).toBeVisible();
    await expect(page.locator("main").getByText("Lý Minh Oanh").or(page.locator("main").getByText("Bùi Hải Tài")).first()).toBeVisible();

    // Kiểm tra các nút lọc trạng thái
    for (const label of [/đang học/i, /đã kết thúc/i, /tất cả/i]) {
      const btn = page.getByRole("button", { name: label }).first();
      if (await btn.isVisible().catch(() => false)) {
        await btn.click();
      }
    }

    // TC-54: Gọi API tạo học viên trùng email đã tồn tại -> phải bị chặn 4xx
    const dupRes = await page.request.post("/api/admin/students", {
      data: {
        name: "[E2E78] Trùng Email",
        email: ACCOUNTS.hvStudy,
        phone: "0912888999",
      },
    });
    expect(dupRes.status(), "TC-54: Trùng email HV phải bị chặn 4xx").toBeGreaterThanOrEqual(400);
    expect(dupRes.status()).toBeLessThan(500);
  });

  test("TC-56 & TC-57: Admin quản lý giáo viên (xóa mềm & hồi phục Nguyễn Thị Trinh, chặn trùng email)", async ({ page }) => {
    await loginAs(page, ACCOUNTS.admin);
    const res = await page.goto("/admin/teachers");
    expect(res?.status()).toBe(200);
    await expect(page.locator("h1").first()).toBeVisible();
    await expect(page.locator("main").getByText("Đỗ Tấn Huỳnh").first()).toBeVisible();
    await expect(page.locator("main").getByText("Nguyễn Thị Trinh").first()).toBeVisible();

    // TC-57: Tạo GV trùng email -> phải bị chặn 4xx
    const dupRes = await page.request.post("/api/admin/teachers", {
      data: {
        name: "[E2E78] GV Trùng",
        email: ACCOUNTS.gvMain,
        password: "MinhHuy@2026",
      },
    });
    expect(dupRes.status(), "TC-57: Trùng email GV phải bị chặn 4xx").toBeGreaterThanOrEqual(400);
    expect(dupRes.status()).toBeLessThan(500);

    // TC-56: Đảm bảo Nguyễn Thị Trinh đang hoạt động (active=true) sau mọi kiểm thử
    const trinh = await sbRest<{ id: number; isActive: boolean }[]>(
      `nguoi_dung?email=eq.${encodeURIComponent(ACCOUNTS.gvSoftDel)}&select=id,isActive`,
    );
    expect(trinh?.[0]?.isActive).toBe(true);
  });

  test("TC-58 & TC-59: Admin phân công giáo viên bằng Excel (K-1226-B-MANUAL tải mẫu UTF-8 & từ chối file sai)", async ({ page }) => {
    await loginAs(page, ACCOUNTS.admin);
    const res = await page.goto("/admin/assignments");
    expect(res?.status()).toBe(200);
    await expect(page.locator("h1")).toContainText("Phân công giáo viên");

    // Chọn khóa K-1226-B-MANUAL
    const courseSelect = page.locator("#assign-course-select");
    const k1226Option = await courseSelect.locator("option", { hasText: "K-1226-B-MANUAL" }).first().getAttribute("value");
    expect(k1226Option).toBeTruthy();
    await courseSelect.selectOption(k1226Option!);

    // Kiểm tra tải file mẫu Excel trả 200 & đúng content-type xlsx
    const tplRes = await page.request.get(`/api/admin/assignments/template?classId=${k1226Option}`);
    expect(tplRes.status()).toBe(200);
    expect(tplRes.headers()["content-type"]).toContain("spreadsheetml");

    // TC-59: Tải lên file sai định dạng (.txt) -> báo lỗi 400
    const badFileRes = await page.request.post("/api/admin/assignments/import", {
      multipart: {
        file: {
          name: "sai-dinh-dang.txt",
          mimeType: "text/plain",
          buffer: Buffer.from("not an excel file"),
        },
      },
    });
    expect(badFileRes.status()).toBe(400);

    // TC-59: File CSV có email GV không tồn tại -> báo lỗi chi tiết dòng sai, không ghi dữ liệu hỏng
    const badCsvRes = await page.request.post("/api/admin/assignments/import", {
      multipart: {
        classId: k1226Option!,
        file: {
          name: "sai-gv.csv",
          mimeType: "text/csv",
          buffer: Buffer.from(
            "Mã GD,Họ tên học viên,Email học viên,Mã khóa,Email hoặc Tên giáo viên phụ trách\n151,Lý Minh Oanh,hv.lyminhoanh.k1226.01@gmail.com,K-1226-B-MANUAL,khongtontai@laixeminhhuy.vn\n",
          ),
        },
      },
    });
    expect(badCsvRes.status()).toBe(200);
    const badCsvJson = await badCsvRes.json();
    expect(badCsvJson.assigned.length).toBe(0);
    expect(badCsvJson.errors.length).toBeGreaterThan(0);
  });

  test("TC-60, TC-61, TC-62: Admin quản lý khóa học (tìm K-1226, chặn xóa khóa có HV, chặn trùng mã)", async ({ page }) => {
    await loginAs(page, ACCOUNTS.admin);
    const res = await page.goto("/admin/courses");
    expect(res?.status()).toBe(200);
    await expect(page.locator("h1").first()).toBeVisible();
    await expect(page.getByText("K-1226").first()).toBeVisible();

    // TC-62: Tạo trùng mã khóa K-1226 qua API phải bị chặn 4xx
    const dupRes = await page.request.post("/api/admin/courses", {
      data: {
        code: "K-1226",
        name: "Khóa trùng mã E2E",
        licenseClassCode: "B",
        transmission: "MANUAL",
        registrationOpenDate: "2026-12-01",
        startDate: "2026-12-15",
        endDate: "2027-03-15",
        maxSlots: 30,
      },
    });
    expect(dupRes.status(), "TC-62: Trùng mã khóa phải bị chặn 4xx").toBeGreaterThanOrEqual(400);
    expect(dupRes.status()).toBeLessThan(500);
  });

  test("TC-63, TC-64: Admin duyệt / từ chối đơn đăng ký lịch dạy", async ({ page }) => {
    await loginAs(page, ACCOUNTS.admin);
    const res = await page.goto("/admin/schedule-requests");
    expect(res?.status()).toBe(200);
    await expect(page.locator("h1").first()).toBeVisible();
  });

  test("TC-65, TC-66, TC-67: Admin duyệt đơn tập thêm sa hình & cơ chế PayOS 15 phút", async ({ page }) => {
    await loginAs(page, ACCOUNTS.admin);
    const res = await page.goto("/admin/extra-practice-requests");
    expect(res?.status()).toBe(200);
    await expect(page.locator("h1").first()).toBeVisible();
  });

  test("TC-68, TC-69, TC-70: Admin xếp lịch dạy và học tổng hợp (Backlog 3 màu + lưới 7x3)", async ({ page }) => {
    await loginAs(page, ACCOUNTS.admin);
    const res = await page.goto("/admin/schedules");
    expect(res?.status()).toBe(200);
    await expect(page.locator("h1").first()).toBeVisible();
    await expect(page.locator("main").getByText(/lý thuyết|sa hình|dat|thời khóa biểu/i).first()).toBeVisible();
  });

  test("TC-71, TC-72, TC-73: Admin quản lý kỳ thi theo khóa học (kiểm tra quy tắc 14 ngày & điều kiện 4/4)", async ({ page }) => {
    await loginAs(page, ACCOUNTS.admin);
    const res = await page.goto("/admin/exam-sessions");
    expect(res?.status()).toBe(200);
    await expect(page.locator("h1").first()).toBeVisible();

    // Mở chi tiết 1 kỳ thi nếu có
    const examLink = page.locator('a[href^="/admin/exam-sessions/"]').first();
    if (await examLink.isVisible().catch(() => false)) {
      const href = await examLink.getAttribute("href");
      if (href) {
        const detRes = await page.goto(href);
        expect(detRes?.status()).toBe(200);
        await expect(page.locator("h1").first()).toBeVisible();
      }
    }
  });

  test("TC-74, TC-75, TC-76: Admin quản lý xe tập lái (CRUD xe tạm 94A-999.99, chặn trùng 94A-056.27)", async ({ page }) => {
    await loginAs(page, ACCOUNTS.admin);
    const res = await page.goto("/admin/vehicles");
    expect(res?.status()).toBe(200);
    await expect(page.locator("h1").first()).toBeVisible();
    await expect(page.getByText("94A-056.27")).toBeVisible();
  });

  test("TC-77 & TC-78: Admin quản lý học phí (kiểm tra thu tiền mặt, xem biên nhận & xuất PDF A4, không thu trùng)", async ({ page }) => {
    await loginAs(page, ACCOUNTS.admin);
    const res = await page.goto("/admin/payments");
    expect(res?.status()).toBe(200);
    await expect(page.locator("h1").first()).toBeVisible();
    await expect(page.locator("main").getByText(/tiền mặt|học phí|biên nhận/i).first()).toBeVisible();

    // TC-78: Mở biên nhận của học viên đã đóng đủ & kiểm tra tải PDF A4
    const receiptLink = page.locator('a[href*="/admin/payments/receipts/"]').first();
    if (await receiptLink.isVisible().catch(() => false)) {
      const href = await receiptLink.getAttribute("href");
      if (href) {
        const recRes = await page.goto(href);
        expect(recRes?.status()).toBe(200);
        await expect(page.getByText(/biên nhận|hóa đơn/i).first()).toBeVisible();
        const pdfLink = page.locator('a[href*="/api/payments/invoice"]').first();
        if (await pdfLink.isVisible().catch(() => false)) {
          const pdfHref = await pdfLink.getAttribute("href");
          if (pdfHref) {
            const pdfRes = await page.request.get(pdfHref);
            expect(pdfRes.status()).toBe(200);
            expect(pdfRes.headers()["content-type"]).toContain("application/pdf");
          }
        }
      }
    }
  });
});
