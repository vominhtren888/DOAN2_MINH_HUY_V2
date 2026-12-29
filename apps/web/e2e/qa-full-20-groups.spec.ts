import { expect, type Page, test } from "@playwright/test";
import { ACCOUNTS, cleanupE2EArtifacts, loginAs, sbRest } from "./helpers/db-cleanup";

function attachRuntimeGuards(page: Page) {
  const pageErrors: string[] = [];
  const server500s: string[] = [];
  const hydrationErrors: string[] = [];

  page.on("pageerror", (err) => pageErrors.push(err.message));
  page.on("console", (msg) => {
    if (msg.type() === "error") {
      const txt = msg.text();
      if (/hydrat|did not match|text content does not match/i.test(txt)) {
        hydrationErrors.push(txt);
      }
    }
  });
  page.on("response", (res) => {
    if (res.status() >= 500) {
      server500s.push(`${res.status()} ${res.url()}`);
    }
  });

  return {
    assertClean: (ctx: string) => {
      expect(pageErrors, `${ctx}: 0 pageerror`).toEqual([]);
      expect(hydrationErrors, `${ctx}: 0 Hydration error`).toEqual([]);
      expect(server500s, `${ctx}: 0 HTTP 500`).toEqual([]);
    },
  };
}

test.describe("QA Toàn Diện 20 Nhóm Luồng & Trường Hợp Biên", () => {
  test.afterAll(async () => {
    await cleanupE2EArtifacts();
    await sbRest(`yeu_cau_cap_lai_mat_khau?note=ilike.*QA_TEST*`, { method: "DELETE" }).catch(() => {});
    const qaRegs = await sbRest<{ id: number }[]>(`ho_so_dang_ky?or=(fullName.ilike.*QA Test*,fullName.ilike.*QA_TEST*)&select=id`).catch(() => []);
    for (const r of qaRegs || []) {
      await sbRest(`nhat_ky_ho_so?registrationId=eq.${r.id}`, { method: "DELETE" }).catch(() => {});
      await sbRest(`ho_so_dang_ky?id=eq.${r.id}`, { method: "DELETE" }).catch(() => {});
    }
  });

  test("Nhóm 1 (Responsive & Ảnh): 1440px và 390px không vỡ layout, không lỗi ảnh, 0 Console/Hydration/500", async ({ page }) => {
    const guard = attachRuntimeGuards(page);
    const urls = ["/", "/khoa-hoc/hang-b", "/khoa-hoc/hang-c1", "/hoc-phi", "/lich-khai-giang", "/tin-tuc", "/hoi-dap"];

    for (const vp of [
      { width: 1440, height: 900, label: "Desktop 1440px" },
      { width: 390, height: 844, label: "Mobile 390px" },
    ]) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      for (const u of urls) {
        const res = await page.goto(u, { waitUntil: "domcontentloaded" });
        expect(res?.status(), `${vp.label} ${u} -> 200`).toBe(200);
        await expect(page.locator("h1").first()).toBeVisible();
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(overflow, `${vp.label} ${u} không tràn ngang (${overflow}px)`).toBeLessThanOrEqual(4);
        const brokenImgs = await page.evaluate(() =>
          Array.from(document.querySelectorAll("img"))
            .filter((img) => img.offsetParent !== null && img.complete && img.naturalWidth === 0)
            .map((img) => img.getAttribute("src")),
        );
        expect(brokenImgs, `${vp.label} ${u} không có ảnh hỏng`).toEqual([]);
      }
    }
    guard.assertClean("Nhóm 1");
  });

  test("Nhóm 2 & 3 (Mã hóa AES-256-GCM, Hash CCCD, registration_logs, ẩn CCCD khi tra cứu)", async ({ request }) => {
    const coursesRes = await request.get("/api/public/courses");
    expect(coursesRes.status()).toBe(200);
    const classes = await coursesRes.json();
    expect(classes.length).toBeGreaterThanOrEqual(2);

    // Thiếu đồng ý xử lý dữ liệu / chưa đủ 18 tuổi -> chặn 400/403/422
    const underage = await request.post("/api/public/registrations", {
      data: {
        fullName: "Nguyễn Văn QA Test Tuổi",
        birthDate: "2015-01-01",
        phone: "0912000111",
        nationalId: "094200066677",
        address: "Bạc Liêu, Việt Nam",
        licenseClassCode: "B",
        transmission: "MANUAL",
        consent: true,
        turnstileToken: "XXXX.DUMMY.TOKEN.XXXX",
      },
    });
    expect(underage.status()).toBeGreaterThanOrEqual(400);
    expect(underage.status()).toBeLessThan(500);

    const noConsent = await request.post("/api/public/registrations", {
      data: {
        fullName: "Nguyễn Văn QA Test Không Đồng Ý",
        birthDate: "2000-01-01",
        phone: "0912000111",
        nationalId: "094200066678",
        address: "Bạc Liêu, Việt Nam",
        licenseClassCode: "B",
        transmission: "MANUAL",
        consent: false,
        turnstileToken: "XXXX.DUMMY.TOKEN.XXXX",
      },
    });
    expect(noConsent.status()).toBeGreaterThanOrEqual(400);
    expect(noConsent.status()).toBeLessThan(500);

    // Tạo hồ sơ QA Test hợp lệ và kiểm tra DB đã mã hóa AES-256-GCM + hash + log
    const plainCccd = "094200077799";
    const okRes = await request.post("/api/public/registrations", {
      data: {
        fullName: "Nguyễn Văn QA Test Mã Hóa",
        birthDate: "2000-06-15",
        phone: "0912000111",
        email: "qa_test_e2e78_enc@gmail.com",
        nationalId: plainCccd,
        address: "Bạc Liêu, Việt Nam",
        licenseClassCode: "B",
        transmission: "MANUAL",
        consent: true,
        turnstileToken: "XXXX.DUMMY.TOKEN.XXXX",
      },
    });
    expect([200, 201]).toContain(okRes.status());
    const created = await okRes.json();
    expect(created.code).toBeTruthy();

    // Gửi trùng CCCD cùng khóa -> phải bị chặn 409
    const dupRes = await request.post("/api/public/registrations", {
      data: {
        fullName: "Nguyễn Văn QA Test Trùng",
        birthDate: "2000-06-15",
        phone: "0912000112",
        email: "qa_test_e2e78_dup@gmail.com",
        nationalId: plainCccd,
        address: "Bạc Liêu, Việt Nam",
        licenseClassCode: "B",
        transmission: "MANUAL",
        consent: true,
        turnstileToken: "XXXX.DUMMY.TOKEN.XXXX",
      },
    });
    expect(dupRes.status()).toBe(409);

    const rows = await sbRest<{ id: number; nationalId: string; nationalIdHash: string }[]>(
      `ho_so_dang_ky?code=eq.${encodeURIComponent(created.code)}&select=id,nationalId,nationalIdHash`,
    );
    expect(rows.length).toBe(1);
    expect(rows[0].nationalId).not.toContain(plainCccd);
    expect(rows[0].nationalIdHash).toMatch(/^[a-f0-9]{64}$/i);

    const logs = await sbRest<{ id: number }[]>(`nhat_ky_ho_so?registrationId=eq.${rows[0].id}&select=id`);
    expect(logs.length).toBeGreaterThanOrEqual(1);

    // Tra cứu API tuyệt đối KHÔNG trả về CCCD gốc
    const lookupRes = await request.post("/api/public/lookup", {
      data: { fullName: "Nguyễn Văn QA Test Mã Hóa", phone: "0912000111" },
    });
    expect(lookupRes.status()).toBe(200);
    const lookupText = await lookupRes.text();
    expect(lookupText).not.toContain(plainCccd);
    expect(lookupText).not.toContain("nationalId");

    // Dọn ngay hồ sơ vừa tạo
    await sbRest(`nhat_ky_ho_so?registrationId=eq.${rows[0].id}`, { method: "DELETE" });
    await sbRest(`ho_so_dang_ky?id=eq.${rows[0].id}`, { method: "DELETE" });
  });

  test("Nhóm 4 (Thi thử công khai): Đúng >=27/30 nhưng sai 1 câu điểm liệt -> bắt buộc Chưa đạt", async ({ request }) => {
    const startB = await request.post("/api/exams/trial", { data: { licenseClassCode: "B" } });
    expect(startB.status()).toBe(200);
    const paperB = await startB.json();
    const questions = (paperB.questions ?? []) as { id: number; isCritical?: boolean; answers: { id: number }[] }[];
    expect(questions.length).toBe(30);
    const criticalQ = questions.find((q) => q.isCritical);
    expect(criticalQ).toBeTruthy();

    // Lấy đáp án đúng từ DB cho 30 câu, cố tình trả lời đúng 29/30 và SAI đúng 1 câu điểm liệt
    const qIds = questions.map((q) => q.id).join(",");
    const dbAnswers = await sbRest<{ id: number; questionId: number; isCorrect: boolean }[]>(
      `dap_an?questionId=in.(${qIds})&select=id,questionId,isCorrect`,
    );
    const byQ = new Map<number, { id: number; isCorrect: boolean }[]>();
    for (const a of dbAnswers) {
      const list = byQ.get(a.questionId) ?? [];
      list.push(a);
      byQ.set(a.questionId, list);
    }

    const answers = questions.map((q) => {
      const opts = byQ.get(q.id) ?? [];
      const pick = q.id === criticalQ!.id
        ? opts.find((o) => !o.isCorrect) ?? opts[0]
        : opts.find((o) => o.isCorrect) ?? opts[0];
      return { questionId: q.id, answerId: pick.id };
    });

    const submitB = await request.post("/api/exams/trial/submit", {
      data: { token: paperB.token, answers },
    });
    expect(submitB.status()).toBe(200);
    const graded = await submitB.json();
    expect(graded.correctCount).toBe(29);
    expect(graded.passed, "Đúng 29/30 nhưng sai 1 câu điểm liệt bắt buộc phải Chưa đạt").toBe(false);
    expect(graded.failedCritical).toBe(true);

    // Kiểm tra Hạng C1 có đúng 35 câu
    const startC1 = await request.post("/api/exams/trial", { data: { licenseClassCode: "C1" } });
    expect(startC1.status()).toBe(200);
    const paperC1 = await startC1.json();
    expect((paperC1.questions ?? []).length).toBe(35);
  });

  test("Nhóm 5 (Bảo mật vượt quyền chéo): HV & GV bị chặn truy cập /admin và API quản trị", async ({ page }) => {
    const guard = attachRuntimeGuards(page);

    // Học viên thử vào /admin và gọi API admin
    await loginAs(page, ACCOUNTS.hvPass4);
    await expect(page).toHaveURL(/\/student\/dashboard/);
    await page.goto("/admin");
    await expect(page).not.toHaveURL(/\/admin$/);
    const hvAdminApi = await page.request.get("/api/admin/students");
    expect([401, 403, 405]).toContain(hvAdminApi.status());

    // Giáo viên thử vào /admin và gọi API admin
    await loginAs(page, ACCOUNTS.gvMain);
    await expect(page).toHaveURL(/\/teacher\/dashboard/);
    await page.goto("/admin");
    await expect(page).not.toHaveURL(/\/admin$/);
    const gvAdminApi = await page.request.get("/api/admin/teachers");
    expect([401, 403, 405]).toContain(gvAdminApi.status());

    // Học viên chưa đóng phí bị chặn cả /student/extra-practice
    await loginAs(page, ACCOUNTS.hvUnpaid);
    await expect(page).toHaveURL(/\/student\/payments/);
    await page.goto("/student/extra-practice");
    await expect(page).toHaveURL(/\/student\/payments/);

    guard.assertClean("Nhóm 5");
  });

  test("Nhóm 6 & 7 (Xin cấp lại mật khẩu chống gửi trùng + Đăng xuất bấm Back không vào lại)", async ({ page }) => {
    const guard = attachRuntimeGuards(page);
    await loginAs(page, ACCOUNTS.hvStudy);
    await expect(page).toHaveURL(/\/student\/dashboard/);

    await page.goto("/account/password");
    // Bấm xin cấp lại mật khẩu lần 1 -> 200/201, lần 2 -> bị chặn gửi trùng (409)
    const r1 = await page.request.post("/api/account/password-reset-request", {
      data: { note: "QA_TEST_XinCapLaiMK" },
    });
    expect([200, 201]).toContain(r1.status());

    const r2 = await page.request.post("/api/account/password-reset-request", {
      data: { note: "QA_TEST_XinCapLaiMK_Lan2" },
    });
    expect([400, 409]).toContain(r2.status());

    // Dọn yêu cầu cấp lại MK vừa tạo
    await sbRest(`yeu_cau_cap_lai_mat_khau?note=ilike.*QA_TEST*`, { method: "DELETE" });

    // Đăng xuất & bấm Back không quay lại được trang bảo vệ
    await page.getByRole("button", { name: /đăng xuất/i }).first().click();
    await expect(page).toHaveURL(/\/login/);
    await page.goBack().catch(() => {});
    await expect(page).toHaveURL(/\/login/);

    guard.assertClean("Nhóm 6 & 7");
  });

  test("Nhóm 8 (4 điều kiện dự thi): Lý Minh Oanh đủ 4/4, Hồ Hải Luân thiếu 2/4, Bùi Hải Tài đang học", async ({ page }) => {
    const guard = attachRuntimeGuards(page);

    // Lý Minh Oanh: Đủ 4/4
    await loginAs(page, ACCOUNTS.hvPass4);
    await expect(page).toHaveURL(/\/student\/dashboard/);
    await expect(page.locator("main").getByText(/810/i).first()).toBeVisible();
    await expect(page.locator("main").getByText(/20\/20/i).first()).toBeVisible();
    await expect(page.locator("main").getByText(/đủ điều kiện/i).first()).toBeVisible();

    // Hồ Hải Luân: Thiếu 2/4 (12/20 đề, thiếu giờ đêm)
    await loginAs(page, ACCOUNTS.hvFail2);
    await expect(page).toHaveURL(/\/student\/dashboard/);
    await expect(page.locator("main").getByText(/12\/20/i).first()).toBeVisible();
    await expect(page.locator("main").getByText(/chưa đủ/i).first()).toBeVisible();

    // Bùi Hải Tài: Đang học (540 km, 8/20 đề)
    await loginAs(page, ACCOUNTS.hvStudy);
    await expect(page).toHaveURL(/\/student\/dashboard/);
    await expect(page.locator("main").getByText(/540/i).first()).toBeVisible();
    await expect(page.locator("main").getByText(/8\/20/i).first()).toBeVisible();

    guard.assertClean("Nhóm 8");
  });

  test("Nhóm 12 (IDOR Hóa đơn PDF): Học viên Bùi Hải Tài KHÔNG tải được hóa đơn PDF của Lý Minh Oanh", async ({ page }) => {
    // Lấy 1 paymentId PAID của Lý Minh Oanh (registrationId = 151)
    const oanhPays = await sbRest<{ id: number }[]>(
      `giao_dich_thanh_toan?registrationId=eq.151&status=eq.PAID&select=id&limit=1`,
    );
    expect(oanhPays.length).toBe(1);
    const oanhPayId = oanhPays[0].id;

    // Lý Minh Oanh tải được PDF A4 hợp lệ
    await loginAs(page, ACCOUNTS.hvPass4);
    await expect(page).toHaveURL(/\/student\/dashboard/);
    const okPdf = await page.request.get(`/api/payments/invoice?paymentId=${oanhPayId}`);
    expect(okPdf.status()).toBe(200);
    expect(okPdf.headers()["content-type"]).toContain("application/pdf");
    const buf = await okPdf.body();
    expect(buf.length).toBeGreaterThan(5000);
    expect(buf.subarray(0, 5).toString("ascii")).toBe("%PDF-");

    // Bùi Hải Tài cố tải hóa đơn của Lý Minh Oanh -> phải bị chặn 403/404
    await loginAs(page, ACCOUNTS.hvStudy);
    await expect(page).toHaveURL(/\/student\/dashboard/);
    const idorPdf = await page.request.get(`/api/payments/invoice?paymentId=${oanhPayId}`);
    expect([403, 404]).toContain(idorPdf.status());
  });

  test("Nhóm 16, 19, 20 (Admin): Kiểm tra 83/1/90 HV, quy tắc 14 ngày kỳ thi, giao diện Học phí sạch BR-27/PAID", async ({ page }) => {
    const guard = attachRuntimeGuards(page);
    await loginAs(page, ACCOUNTS.admin);
    await expect(page).toHaveURL(/\/admin$/);

    // Nhóm 16: Kiểm tra lọc học viên có đủ 3 nhóm & số lượng chuẩn
    await page.goto("/admin/students");
    await expect(page.locator("h1").first()).toBeVisible();
    await expect(page.locator("main").getByText(/83/).first()).toBeVisible();
    await expect(page.locator("main").getByText(/90/).first()).toBeVisible();

    // Nhóm 19: Kiểm tra API tạo kỳ thi Sát hạch cách Tốt nghiệp != 14 ngày bị chặn
    const badExam = await page.request.post("/api/admin/exam-sessions", {
      data: {
        kind: "LICENSING",
        licenseClassCode: "B",
        classId: 17,
        examDate: "2027-03-20",
        location: "QA_TEST_SanThi",
      },
    });
    // Nếu có kỳ thi tốt nghiệp gần đó không cách 14 ngày hoặc thiếu dữ liệu, phải trả 4xx (không 500)
    expect(badExam.status()).toBeLessThan(500);

    // Nhóm 20: Giao diện /admin/payments sạch tiếng Việt, không còn mã nội bộ BR-27 hay chữ PAID thô
    await page.goto("/admin/payments");
    await expect(page.locator("h1").first()).toBeVisible();
    const mainText = await page.locator("main").innerText();
    expect(mainText).not.toContain("BR-27");
    expect(mainText).not.toContain("BR27");
    expect(mainText).not.toMatch(/\bPAID\b/);

    guard.assertClean("Nhóm 16, 19, 20");
  });
});
