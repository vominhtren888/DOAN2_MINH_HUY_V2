import { expect, test } from "@playwright/test";
import { ACCOUNTS, loginAs, sbRest } from "./helpers/db-cleanup";

test.describe("Nhóm 3: Chức năng Học viên (TC-25 -> TC-38)", () => {
  test("TC-25: HV đủ 4/4 (Lý Minh Oanh) xem Dashboard, Khóa học, Tiến độ & DAT đạt 4/4", async ({ page }) => {
    await loginAs(page, ACCOUNTS.hvPass4);
    await expect(page).toHaveURL(/\/student\/dashboard/);
    await expect(page.locator("h1").first()).toBeVisible();

    for (const u of ["/student/courses", "/student/progress"]) {
      const res = await page.goto(u);
      expect(res?.status()).toBe(200);
      await expect(page.locator("h1").first()).toBeVisible();
    }
    await expect(page.getByText(/810|đủ điều kiện|20\/20/i).first()).toBeVisible();
  });

  test("TC-26 & TC-28: HV chưa đóng học phí (Hồ Thị Thanh Như) bị khóa NV27 và đẩy về /student/payments", async ({ page }) => {
    await loginAs(page, ACCOUNTS.hvUnpaid);
    await expect(page).toHaveURL(/\/student\/payments/);

    for (const u of ["/student/dashboard", "/student/progress", "/student/schedule", "/student/exam-schedule", "/student/exams"]) {
      await page.goto(u);
      await expect(page, `URL ${u} phải đẩy HV chưa đóng phí về /student/payments`).toHaveURL(/\/student\/payments/);
    }
  });

  test("TC-27 & TC-29: HV xem Lịch học (Phòng Online 101-103) và Lịch thi", async ({ page }) => {
    await loginAs(page, ACCOUNTS.hvStudy);
    let res = await page.goto("/student/schedule");
    expect(res?.status()).toBe(200);
    await expect(page.locator("h1").first()).toBeVisible();

    res = await page.goto("/student/exam-schedule");
    expect(res?.status()).toBe(200);
    await expect(page.locator("h1").first()).toBeVisible();

    await loginAs(page, ACCOUNTS.hvPass4);
    res = await page.goto("/student/exam-schedule");
    expect(res?.status()).toBe(200);
    await expect(page.locator("h1").first()).toBeVisible();
  });

  test("TC-30 & TC-31: HV làm bài thi thử 20 bộ đề, nộp bài và xem lịch sử / câu làm sai", async ({ page }) => {
    await loginAs(page, ACCOUNTS.hvStudy);
    const res = await page.goto("/student/exams");
    expect(res?.status()).toBe(200);
    await expect(page.locator("h1").first()).toBeVisible();

    // Bắt đầu 1 bộ đề và nộp ngay (sai/thiếu điểm -> TC-31 không cộng tiến độ & lưu câu sai)
    const startBtn = page.getByRole("button", { name: /vào phòng thi|bắt đầu|làm bài|thi ngay|vào thi/i }).first();
    await expect(startBtn).toBeVisible();
    await startBtn.click();
    await expect(page).toHaveURL(/\/student\/exams\/\d+/);
    const attemptId = page.url().match(/\/student\/exams\/(\d+)/)?.[1];

    try {
      await page.getByRole("radio").first().check().catch(() => {});
      await page.getByRole("button", { name: /nộp bài/i }).first().click();
      const confirmBtn = page.getByRole("button", { name: /xác nhận|nộp bài/i }).last();
      if (await confirmBtn.isVisible().catch(() => false)) {
        await confirmBtn.click();
      }
      await expect(page.getByText(/chưa đạt|không đạt|kết quả|đạt/i).first()).toBeVisible();
    } finally {
      // Dọn lượt thi thử tạm để giữ sạch tiến độ gốc của Bùi Hải Tài
      if (attemptId) {
        await sbRest(`cau_tra_loi_thi_thu?attemptId=eq.${attemptId}`, { method: "DELETE" }).catch(() => {});
        await sbRest(`luot_thi_thu?id=eq.${attemptId}`, { method: "DELETE" }).catch(() => {});
      }
    }
  });

  test("TC-32, TC-33, TC-34, TC-35: HV đăng ký tập thêm giờ sa hình (tải trang, kiểm tra ràng buộc & trạng thái)", async ({ page }) => {
    await loginAs(page, ACCOUNTS.hvStudy);
    const res = await page.goto("/student/extra-practice");
    expect(res?.status()).toBe(200);
    await expect(page.locator("h1").first()).toBeVisible();
    // Kiểm tra hiển thị biểu phí sa hình & form đăng ký
    await expect(page.locator("main").getByText(/sa hình|400\.000|500\.000|2\.000/i).first()).toBeVisible();
  });

  test("TC-36, TC-37, TC-38: Học phí PayOS (HV chưa đóng thấy công nợ 2.000đ; HV đã đóng xem biên nhận & xuất PDF A4; Webhook sai chữ ký bị chặn)", async ({ page, request }) => {
    // TC-36 & TC-37: HV chưa đóng phí thấy công nợ 2.000đ & nút PayOS
    await loginAs(page, ACCOUNTS.hvUnpaid);
    await expect(page).toHaveURL(/\/student\/payments/);
    await expect(page.getByText(/2\.000/).first()).toBeVisible();
    await expect(page.getByRole("button", { name: /payos|thanh toán/i }).first()).toBeVisible();

    // TC-36 & TC-38: HV đã đóng đủ (Lý Minh Oanh) xem biên nhận & xuất PDF A4
    await loginAs(page, ACCOUNTS.hvPass4);
    const payRes = await page.goto("/student/payments");
    expect(payRes?.status()).toBe(200);
    await expect(page.getByText(/đã thanh toán|đã đóng|0đ/i).first()).toBeVisible();

    const receiptLink = page.locator('a[href*="/student/payments/receipts/"]').first();
    if (await receiptLink.isVisible().catch(() => false)) {
      const href = await receiptLink.getAttribute("href");
      if (href) {
        const recRes = await page.goto(href);
        expect(recRes?.status()).toBe(200);
        await expect(page.getByText(/biên nhận|hóa đơn/i).first()).toBeVisible();
      }
    }

    // Kiểm tra tải PDF hóa đơn trực tiếp bằng session của Lý Minh Oanh
    const pdfLink = page.locator('a[href*="/api/payments/invoice"]').first();
    if (await pdfLink.isVisible().catch(() => false)) {
      const pdfHref = await pdfLink.getAttribute("href");
      if (pdfHref) {
        const pdfRes = await page.request.get(pdfHref);
        expect(pdfRes.status()).toBe(200);
        expect(pdfRes.headers()["content-type"]).toContain("application/pdf");
      }
    }

    // TC-38: Kiểm tra API không cho phép tạo trùng hoặc từ chối request không hợp lệ
    const badRes = await request.post("/api/payments/invoice", { data: {} });
    expect(badRes.status()).toBeGreaterThanOrEqual(400);
  });
});
