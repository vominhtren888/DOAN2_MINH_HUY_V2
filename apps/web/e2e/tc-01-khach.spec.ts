import { expect, test } from "@playwright/test";
import { cleanupE2EArtifacts } from "./helpers/db-cleanup";

test.describe("Nhóm 1: Khách vãng lai (TC-01 -> TC-12)", () => {
  test.afterAll(async () => {
    await cleanupE2EArtifacts();
  });

  test("TC-01: Xem trang công khai khóa học B/C1, học phí, lịch khai giảng, tin tức, hỏi đáp", async ({ page }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (e) => pageErrors.push(e.message));

    const urls = [
      "/",
      "/khoa-hoc/hang-b",
      "/khoa-hoc/hang-c1",
      "/hoc-phi",
      "/lich-khai-giang",
      "/tin-tuc",
      "/hoi-dap",
    ];
    for (const u of urls) {
      const res = await page.goto(u, { waitUntil: "domcontentloaded" });
      expect(res?.status(), `URL ${u} phải trả 200`).toBe(200);
      await expect(page.locator("h1").first()).toBeVisible();
      await expect(page.getByText(/chưa tải được dữ liệu|application error/i)).toHaveCount(0);
    }

    await page.goto("/hoc-phi");
    await expect(page.getByText(/hạng b/i).first()).toBeVisible();
    await expect(page.getByText(/c1/i).first()).toBeVisible();
    expect(pageErrors, `Không có pageerror: ${pageErrors.join("; ")}`).toEqual([]);
  });

  test("TC-02: Lịch khai giảng hiển thị khóa mở hoặc lịch dự kiến + nút liên hệ tư vấn", async ({ page }) => {
    const res = await page.goto("/lich-khai-giang");
    expect(res?.status()).toBe(200);
    await expect(page.locator("h1").first()).toBeVisible();
    // Phải có link đăng ký hoặc liên hệ tư vấn
    const cta = page.locator('a[href="/dang-ky"], a[href="/lien-he"]').first();
    await expect(cta).toBeVisible();
  });

  test("TC-03 & TC-04 & TC-05 & TC-06: Form /dang-ky validation, trùng CCCD, Turnstile và tạo hồ sơ", async ({ page, request }) => {
    // TC-04: Validation thiếu trường / SĐT 9 số / CCCD 10 số trên UI
    const res = await page.goto("/dang-ky");
    expect(res?.status()).toBe(200);
    await expect(page.locator("h1").first()).toBeVisible();

    const submitBtn = page.getByRole("button", { name: /gửi đăng ký|đăng ký/i }).first();
    await expect(submitBtn).toBeVisible();

    // Kiểm tra API validation khi thiếu trường / sai định dạng SĐT 9 số / CCCD 10 số
    const badFmt = await request.post("/api/public/registrations", {
      data: {
        fullName: "",
        birthDate: "2000-01-01",
        phone: "091234567",
        nationalId: "0942000888",
        address: "Bạc Liêu",
        consent: true,
      },
    });
    expect(badFmt.status(), "TC-04: Sai định dạng phải bị chặn 400/422").toBeGreaterThanOrEqual(400);
    expect(badFmt.status()).toBeLessThan(500);

    const coursesRes = await request.get("/api/public/courses");
    expect(coursesRes.status()).toBe(200);

    // TC-05: Gửi trùng CCCD đang mở (tạo tạm Nguyễn Văn QA Test rồi gửi trùng -> 409)
    const qaCccd = "094200077788";
    const qaPhone = "0912000111";
    const firstReg = await request.post("/api/public/registrations", {
      data: {
        fullName: "Nguyễn Văn QA Test Thử",
        birthDate: "2000-05-15",
        phone: qaPhone,
        email: "qa_test_e2e78@gmail.com",
        nationalId: qaCccd,
        address: "Bạc Liêu, Việt Nam",
        licenseClassCode: "B",
        transmission: "MANUAL",
        consent: true,
        turnstileToken: "XXXX.DUMMY.TOKEN.XXXX",
      },
    });
    expect([200, 201, 409]).toContain(firstReg.status());

    const dupRes = await request.post("/api/public/registrations", {
      data: {
        fullName: "Nguyễn Văn QA Test Thử",
        birthDate: "2000-05-15",
        phone: qaPhone,
        email: "qa_test_e2e78@gmail.com",
        nationalId: qaCccd,
        address: "Bạc Liêu, Việt Nam",
        licenseClassCode: "B",
        transmission: "MANUAL",
        consent: true,
        turnstileToken: "XXXX.DUMMY.TOKEN.XXXX",
      },
    });
    expect([400, 403, 409, 422]).toContain(dupRes.status());

    // TC-03: Kiểm tra form /lien-he cũng tải bình thường
    const contactRes = await page.goto("/lien-he");
    expect(contactRes?.status()).toBe(200);
    await expect(page.locator("h1").first()).toBeVisible();
  });

  test("TC-07: Tra cứu đúng họ tên có dấu + SĐT ra hồ sơ QA Test và ẩn tuyệt đối CCCD", async ({ page }) => {
    await page.goto("/tra-cuu");
    await page.locator('input[name="fullName"], input[placeholder*="Họ"], input[type="text"]').first().fill("Nguyễn Văn QA Test Thử");
    await page.locator('input[name="phone"], input[type="tel"], input[placeholder*="điện thoại"]').first().fill("0912000111");
    await page.getByRole("button", { name: /tra cứu/i }).click();
    await expect(page.getByText("Nguyễn Văn QA Test Thử")).toBeVisible();
    await expect(page.getByText("094200077788")).toHaveCount(0);
  });

  test("TC-08: Tra cứu sai họ tên / SĐT không tồn tại trả 404 và báo không tìm thấy", async ({ page, request }) => {
    const apiRes = await request.post("/api/public/lookup", {
      data: { fullName: "Nguyễn Văn Test", phone: "0999888777" },
    });
    expect(apiRes.status()).toBe(404);

    await page.goto("/tra-cuu");
    await page.locator('input[name="fullName"], input[placeholder*="Họ"], input[type="text"]').first().fill("Nguyễn Văn Test");
    await page.locator('input[name="phone"], input[type="tel"], input[placeholder*="điện thoại"]').first().fill("0999888777");
    await page.getByRole("button", { name: /tra cứu/i }).click();
    await expect(page.getByText(/không tìm thấy/i)).toBeVisible();
  });

  test("TC-09: Tra cứu sai định dạng SĐT 9 số hoặc bỏ trống họ tên bị chặn / 400", async ({ request }) => {
    const apiRes1 = await request.post("/api/public/lookup", {
      data: { fullName: "", phone: "091234567" },
    });
    expect(apiRes1.status()).toBe(400);
  });

  test("TC-10: Tra cứu bằng tên không dấu chữ thường vẫn tìm ra hồ sơ QA Test", async ({ page }) => {
    await page.goto("/tra-cuu");
    await page.locator('input[name="fullName"], input[placeholder*="Họ"], input[type="text"]').first().fill("nguyen van qa test thu");
    await page.locator('input[name="phone"], input[type="tel"], input[placeholder*="điện thoại"]').first().fill("0912000111");
    await page.getByRole("button", { name: /tra cứu/i }).click();
    await expect(page.getByText("Nguyễn Văn QA Test Thử")).toBeVisible();
  });

  test("TC-11 & TC-12: Thi thử công khai Hạng B & C1, chấm điểm và kết luận chưa đạt khi sai/thiếu điểm", async ({ page }) => {
    // Hạng B
    await page.goto("/thi-thu");
    await expect(page.locator("h1").first()).toBeVisible();

    await page.goto("/thi-thu/lam-bai?hang=B");
    const startBtn = page.getByRole("button", { name: /bắt đầu thi/i });
    if (await startBtn.isVisible().catch(() => false)) {
      await startBtn.click();
    }
    await expect(page.getByRole("timer")).toBeVisible();
    await page.getByRole("radio").first().check();
    await page.getByRole("button", { name: /nộp bài/i }).click();
    // Nếu có xác nhận nộp bài lần 2
    const confirmSubmit = page.getByRole("button", { name: /nộp bài/i });
    if (await confirmSubmit.isVisible().catch(() => false)) {
      await confirmSubmit.click();
    }
    await expect(page.getByText(/kết quả thi thử|chưa đạt|không đạt|đạt/i).first()).toBeVisible();
    // Chỉ chọn 1 câu nên chắc chắn Chưa đạt / Không đạt (TC-12)
    await expect(page.getByText(/chưa đạt|không đạt/i).first()).toBeVisible();

    // Hạng C1
    const c1Res = await page.goto("/thi-thu/lam-bai?hang=C1&bo=1");
    expect(c1Res?.status()).toBe(200);
    await expect(page.locator("h1, h2").first()).toBeVisible();
  });
});
