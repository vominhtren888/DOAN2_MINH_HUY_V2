import { expect, type Page, test } from '@playwright/test';
import { execFileSync } from 'node:child_process';

// Kịch bản lộ trình bộ đề của học viên (BR21). MẶC ĐỊNH BỊ BỎ QUA vì ghi dữ liệu lên database:
// cần xếp tài khoản học viên TEST vào lớp và tạo lượt thi. Chỉ chạy khi người dùng duyệt, bằng:
//   E2E_LO_TRINH=1 npm run test:e2e -w web -- lo-trinh-bo-de
test.skip(process.env.E2E_LO_TRINH !== '1', 'Cần người dùng duyệt: kịch bản này ghi dữ liệu thi thử lên database');

const password = process.env.SEED_TEST_PASSWORD?.trim() ?? '';

// auth.spec cần test_hocvien chờ kích hoạt, kịch bản này cần đã kích hoạt: kích hoạt ngay trước khi chạy
test.beforeAll(() => {
  execFileSync('node', ['../../scripts/chuan-bi-e2e.mjs', 'lo-trinh'], { stdio: 'inherit' });
});

async function login(page: Page, email: string) {
  await page.goto('/login');
  await page.getByLabel('Học viên').check();
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Mật khẩu').fill(password);
  await page.getByRole('button', { name: 'Đăng nhập' }).click();
  await expect(page).toHaveURL('/student/dashboard');
  await page.waitForLoadState('networkidle');
}

test('học viên đã có lớp thấy lộ trình bộ đề và vào được phòng thi từ một đề', async ({ page }) => {
  await login(page, 'test_hocvien@gmail.com');
  await page.goto('/student/exams');
  await expect(page.getByRole('heading', { name: 'Lộ trình thi theo bộ đề' })).toBeVisible();
  const lo = page.getByRole('region', { name: /^Lộ trình hạng / }).first();
  await expect(lo.getByRole('heading', { name: /đạt \d+\/\d+ đề, đã làm \d+ đề/ })).toBeVisible();
  const de1 = lo.getByRole('button', { name: /^Đề số 1: / });
  await expect(de1).toBeVisible();
  await de1.click();
  await expect(page).toHaveURL(/\/student\/exams\/\d+$/);
});
