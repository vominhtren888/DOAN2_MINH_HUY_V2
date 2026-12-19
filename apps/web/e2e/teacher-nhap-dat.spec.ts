import { expect, request, test, type Page } from '@playwright/test';

const API = `http://localhost:${process.env.E2E_PORT || 3000}/api`;
const TEACHER_EMAIL = process.env.TEST_TEACHER_EMAIL?.trim() ?? '';
const PASSWORD = process.env.SEED_TEST_PASSWORD?.trim() ?? '';
const STUDENT_EMAIL = 'e2e.hocvien1@gmail.com';
const STUDENT_ENROLLMENT_ID = 980001;
const STUDENT_NAME = 'Nguyễn Quốc Luân';

async function login(page: Page, email: string, label: 'Giáo viên' | 'Học viên', expectedPath: RegExp) {
  await page.goto('/login');
  await page.getByLabel(label).check();
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Mật khẩu').fill(PASSWORD);
  await page.getByRole('button', { name: 'Đăng nhập' }).click();
  await expect(page).toHaveURL(expectedPath, { timeout: 20_000 });
}

test.describe('Giáo viên nhập DAT cộng thẳng tiến độ (BR12)', () => {
  test.skip(!TEACHER_EMAIL || !PASSWORD, 'Cần TEST_TEACHER_EMAIL và SEED_TEST_PASSWORD.');

  test('GV nhập phiên DAT -> lưu VERIFIED, tăng tiến độ ngay và HV thấy trên /student/dat', async ({ browser }) => {
    test.setTimeout(90_000);

    // Đọc tổng km ban đầu của học viên 1 qua API
    const apiCtx = await request.newContext();
    const loginRes = await apiCtx.post(`${API}/auth/login`, {
      data: { email: TEACHER_EMAIL, password: PASSWORD, portal: 'TEACHER' },
    });
    expect(loginRes.ok(), `GV login API: HTTP ${loginRes.status()}`).toBeTruthy();

    const beforeRes = await apiCtx.get(`${API}/dat/progress/${STUDENT_ENROLLMENT_ID}`);
    expect(beforeRes.ok()).toBeTruthy();
    const before = (await beforeRes.json()) as { dat: { counted: { km: number; hours: number } }; datSessions: { id: number }[] };
    const beforeKm = Number(before.dat.counted.km);
    const beforeCount = before.datSessions.length;

    // Chọn khung giờ duy nhất ở năm 2033 để chạy lặp nhiều lần không trùng EXCLUDE/dedupKey
    const dayOffset = Math.floor(Math.random() * 250) + 1;
    const base = new Date(Date.UTC(2033, 0, dayOffset, 11, 0)); // 18:00 giờ VN
    const pad = (n: number) => String(n).padStart(2, '0');
    const fmtLocal = (d: Date) =>
      `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
    const startStr = fmtLocal(base);
    const endStr = fmtLocal(new Date(base.getTime() + 90 * 60_000));

    // 1. Giáo viên đăng nhập và nhập phiên DAT
    const teacherCtx = await browser.newContext();
    const teacherPage = await teacherCtx.newPage();
    await login(teacherPage, TEACHER_EMAIL, 'Giáo viên', /\/teacher/);
    await teacherPage.goto('/teacher/dat');
    await expect(teacherPage.getByRole('heading', { name: 'Tiến độ DAT học viên' })).toBeVisible();

    await teacherPage.getByRole('button', { name: 'Nhập phiên DAT' }).click();
    await teacherPage.getByLabel(/Học viên/).selectOption(String(STUDENT_ENROLLMENT_ID));
    await teacherPage.getByLabel('Giờ bắt đầu').fill(startStr);
    await teacherPage.getByLabel('Giờ kết thúc').fill(endStr);
    await teacherPage.getByLabel('Số km').fill('12.5');
    await teacherPage.getByLabel('Thời lượng (phút)').fill('90');
    await teacherPage.getByLabel('Chạy đêm (phút)').fill('30');
    await teacherPage.getByLabel(/Ghi chú/).fill('E2E kiểm tra giáo viên nhập DAT');
    await teacherPage.getByRole('button', { name: 'Lưu phiên DAT' }).click();

    await expect(teacherPage.getByText('Đã lưu phiên DAT và cộng thẳng vào tiến độ của học viên.')).toBeVisible({
      timeout: 15_000,
    });

    // Kiểm tra nhãn nguồn "Giáo viên nhập tay" và "Đã xác minh" hiện ngay, không có nút Xóa/Sửa
    const studentSection = teacherPage.locator('details', { hasText: STUDENT_NAME }).first();
    await expect(studentSection.getByText('Giáo viên nhập tay').first()).toBeVisible({ timeout: 15_000 });
    await expect(studentSection.getByText('Đã xác minh').first()).toBeVisible();
    await expect(studentSection.getByRole('button', { name: /Sửa|Xóa/ })).toHaveCount(0);

    // Kiểm tra tiến độ km qua API tăng đúng 12.5 km
    const afterRes = await apiCtx.get(`${API}/dat/progress/${STUDENT_ENROLLMENT_ID}`);
    expect(afterRes.ok()).toBeTruthy();
    const after = (await afterRes.json()) as { dat: { counted: { km: number } }; datSessions: { id: number }[] };
    expect(after.datSessions.length).toBe(beforeCount + 1);
    expect(Number(after.dat.counted.km)).toBeCloseTo(beforeKm + 12.5, 2);

    await teacherCtx.close();
    await apiCtx.dispose();

    // 2. Học viên đăng nhập và kiểm tra /student/dat thấy ngay phiên vừa nhập
    const studentCtx = await browser.newContext();
    const studentPage = await studentCtx.newPage();
    await login(studentPage, STUDENT_EMAIL, 'Học viên', /\/student/);
    await studentPage.goto('/student/dat');
    await expect(studentPage.getByRole('heading', { name: 'Tiến độ DAT' })).toBeVisible();
    await expect(studentPage.getByText('Giáo viên nhập tay').first()).toBeVisible({ timeout: 15_000 });
    await expect(studentPage.getByText('12,5 km').first()).toBeVisible();
    await studentCtx.close();
  });
});
