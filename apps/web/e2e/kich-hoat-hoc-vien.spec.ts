import { expect, type APIRequestContext, type Page, request, test } from '@playwright/test';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

/**
 * Luồng "chờ kích hoạt" (Cách A) + Kế toán/Admin ghi nhận tiền mặt, chạy trên database local.
 * Đặt học viên về CHỜ KÍCH HOẠT bằng cách hủy các phiếu thu tại quầy (qua API, có audit log),
 * sau đó thu thiếu rồi thu đủ Đợt 1 bằng form trên giao diện. Kết thúc: học viên đã kích hoạt.
 *
 *   TEST_STUDENT_EMAIL=... npm run test:e2e -w web -- kich-hoat-hoc-vien.spec.ts
 */

const API = `http://localhost:${process.env.E2E_PORT || 3000}/api`;
const STUDENT_EMAIL = process.env.TEST_STUDENT_EMAIL?.trim() ?? '';
const ADMIN_EMAIL = process.env.TEST_ADMIN_EMAIL?.trim() || 'admin@minhhuy.test';

function readSeedPasswordFallback(): string {
  const envPath = path.resolve(__dirname, '../../api/.env');
  if (!existsSync(envPath)) return '';
  return /^SEED_TEST_PASSWORD=(.+)$/m.exec(readFileSync(envPath, 'utf8'))?.[1]?.trim() ?? '';
}
const PASSWORD = process.env.SEED_TEST_PASSWORD?.trim() || readSeedPasswordFallback();

type Fee = {
  id: number;
  code: string;
  debt: number;
  activated: boolean;
  items: { installment: number; amount: number; paidAmount: number; paid: boolean }[];
  payments: { id: number; channel: string; status: string }[];
};

async function apiLogin(email: string, portal: 'STUDENT' | 'STAFF'): Promise<APIRequestContext> {
  const ctx = await request.newContext();
  const res = await ctx.post(`${API}/auth/login`, { data: { email, password: PASSWORD, portal } });
  expect(res.ok(), `đăng nhập API ${email}: HTTP ${res.status()}`).toBeTruthy();
  return ctx;
}

async function layHocPhi(student: APIRequestContext): Promise<Fee> {
  const res = await student.get(`${API}/payments/me`);
  expect(res.ok()).toBeTruthy();
  const list = (await res.json()) as Fee[];
  expect(list.length).toBeGreaterThan(0);
  return list[0];
}

async function dangNhapGiaoDien(page: Page, label: string, email: string, url: RegExp) {
  await page.goto('/login');
  await page.getByLabel(label).check();
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Mật khẩu').fill(PASSWORD);
  await page.getByRole('button', { name: 'Đăng nhập' }).click();
  await expect(page).toHaveURL(url, { timeout: 20_000 });
}

const BANNER = /Tài khoản đang chờ kích hoạt/;

test.describe.serial('Học viên chờ kích hoạt và thu tiền tại quầy', () => {
  test.skip(!STUDENT_EMAIL || !PASSWORD, 'Cần TEST_STUDENT_EMAIL và SEED_TEST_PASSWORD (hoặc apps/api/.env).');

  let admin: APIRequestContext;
  let student: APIRequestContext;
  let regCode = '';
  let dot1 = 0;

  test.beforeAll(async () => {
    admin = await apiLogin(ADMIN_EMAIL, 'STAFF');
    student = await apiLogin(STUDENT_EMAIL, 'STUDENT');
    let fee = await layHocPhi(student);
    regCode = fee.code;
    // Đưa về chờ kích hoạt: hủy từng phiếu thu tại quầy đang ghi nhận
    for (const p of fee.payments.filter((x) => x.channel === 'CASH' && x.status === 'PAID')) {
      const res = await admin.post(`${API}/admin/payments/cash/${p.id}/cancel`, { data: { reason: 'E2E: đưa về chờ kích hoạt' } });
      expect(res.ok()).toBeTruthy();
    }
    fee = await layHocPhi(student);
    test.skip(fee.activated, 'Đợt 1 đã đóng qua PayOS, không đưa về chờ kích hoạt được.');
    dot1 = fee.items[0].amount - fee.items[0].paidAmount;
  });

  test.afterAll(async () => {
    await admin?.dispose();
    await student?.dispose();
  });

  test('HV chờ kích hoạt: về trang Học phí, có banner, mục học tập bị đẩy về Học phí', async ({ page }) => {
    await dangNhapGiaoDien(page, 'Học viên', STUDENT_EMAIL, /\/student\/payments$/);
    await expect(page.getByText(BANNER)).toBeVisible();
    for (const url of ['/student/theory', '/student/exams', '/student/dashboard']) {
      await page.goto(url);
      await expect(page).toHaveURL(/\/student\/payments$/);
      await expect(page.getByText(BANNER)).toBeVisible();
      await expect(page.locator('body')).not.toContainText(/Application error|Internal Server Error/);
    }
  });

  test('Admin thu thiếu Đợt 1: công nợ giảm đúng, vẫn chờ kích hoạt', async ({ page }) => {
    const partial = Math.floor(dot1 / 2 / 1000) * 1000;
    const before = (await layHocPhi(student)).debt;
    await dangNhapGiaoDien(page, 'Quản trị', ADMIN_EMAIL, /\/admin/);
    await thuTien(page, partial);
    await expect.poll(async () => (await layHocPhi(student)).debt).toBe(before - partial);
    const fee = await layHocPhi(student);
    expect(fee.activated).toBe(false);
    await expect(page.getByText(/Chờ kích hoạt: cần đóng đủ đợt 1/).first()).toBeVisible();
  });

  test('Thu đủ Đợt 1: HV đăng nhập lại và vào được /student/theory', async ({ page }) => {
    const fee = await layHocPhi(student);
    // Qua API để không chạm giới hạn số lần đăng nhập/phút; form giao diện đã được kiểm ở ca trước
    const res = await admin.post(`${API}/admin/payments/cash`, {
      data: { registrationId: fee.id, amount: fee.items[0].amount - fee.items[0].paidAmount, method: 'TIEN_MAT', receiptCode: `E2E-${Date.now()}` },
    });
    expect(res.ok(), `${res.status()} ${await res.text()}`).toBeTruthy();
    await expect.poll(async () => (await layHocPhi(student)).activated).toBe(true);

    await page.context().clearCookies();
    await dangNhapGiaoDien(page, 'Học viên', STUDENT_EMAIL, /\/student\/dashboard$/);
    await page.goto('/student/theory');
    await expect(page).toHaveURL(/\/student\/theory$/);
    await expect(page.getByRole('heading', { name: 'Tra cứu câu hỏi' })).toBeVisible();
    await expect(page.getByText(BANNER)).toHaveCount(0);
  });

  async function thuTien(page: Page, amount: number) {
    await page.goto(`/admin/payments?tab=debts&q=${regCode}`);
    const row = page.getByRole('row').filter({ hasText: regCode });
    await row.getByRole('button', { name: 'Ghi nhận thu tiền' }).click();
    await row.getByLabel('Số tiền (đ)').fill(String(amount));
    await row.getByLabel('Mã phiếu thu (nếu có)').fill(`E2E-${Date.now()}`);
    page.once('dialog', (d) => void d.accept());
    await row.getByRole('button', { name: 'Lưu phiếu thu' }).click();
    await expect(row.getByRole('button', { name: 'Lưu phiếu thu' })).toBeHidden({ timeout: 15_000 });
  }
});
