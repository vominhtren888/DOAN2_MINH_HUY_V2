import { expect, type Page, test } from '@playwright/test';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

/**
 * Chụp tự động 5 ảnh màn hình còn thiếu cho Báo cáo Đồ án 2 (chỉ đọc, không tạo dữ liệu rác):
 *   - pub-01-trang-chu.png (Trang chủ / desktop 1440x900)
 *   - pub-02-form-dang-ky.png (Form đăng ký khóa học /dang-ky?loai=khoa-hoc)
 *   - admin-01-ho-so-tuyen-sinh.png (Quản trị hồ sơ tuyển sinh /admin/registrations)
 *   - admin-02-dat-imports.png (Nhập dữ liệu DAT /admin/dat/imports)
 *   - admin-03-bao-cao-dashboard.png (Dashboard báo cáo Admin /admin/reports)
 */

const SCREENSHOT_DIR = path.resolve(__dirname, '../../../docs/screenshots');

function readSeedPasswordFallback(): string {
  const envPath = path.resolve(__dirname, '../../api/.env');
  if (!existsSync(envPath)) return '';
  try {
    return /^SEED_TEST_PASSWORD=(.+)$/m.exec(readFileSync(envPath, 'utf8'))?.[1]?.trim() ?? '';
  } catch {
    return '';
  }
}

const ADMIN_EMAIL = process.env.TEST_ADMIN_EMAIL?.trim() || 'admin@minhhuy.test';
const PASSWORD = process.env.SEED_TEST_PASSWORD?.trim() || readSeedPasswordFallback();

async function capture(page: Page, fileName: string) {
  mkdirSync(SCREENSHOT_DIR, { recursive: true });
  await page.screenshot({
    path: path.join(SCREENSHOT_DIR, fileName),
    fullPage: true,
  });
}

test.describe('Chụp ảnh báo cáo còn lại (Công khai & Admin - chỉ đọc)', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test('chụp trang chủ và form đăng ký khóa học công khai', async ({ page }) => {
    await page.goto('/', { waitUntil: 'networkidle' });
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await capture(page, 'pub-01-trang-chu.png');

    await page.goto('/dang-ky?loai=khoa-hoc', { waitUntil: 'networkidle' });
    await expect(page.getByRole('heading', { name: 'Đăng ký học lái xe', level: 1 })).toBeVisible();
    await capture(page, 'pub-02-form-dang-ky.png');
  });

  test('đăng nhập Admin và chụp hồ sơ tuyển sinh, DAT imports, dashboard báo cáo', async ({ page }) => {
    test.skip(!PASSWORD, 'Thiếu SEED_TEST_PASSWORD để đăng nhập Admin TEST.');
    test.setTimeout(90_000);

    await page.goto('/login');
    await page.getByLabel('Quản trị').check();
    await page.getByLabel('Email').fill(ADMIN_EMAIL);
    await page.getByLabel('Mật khẩu').fill(PASSWORD);
    await page.getByRole('button', { name: 'Đăng nhập' }).click();
    await expect(page).toHaveURL('/admin', { timeout: 25_000 });
    await page.waitForLoadState('networkidle');

    // 1. Hồ sơ tuyển sinh (kèm bộ lọc trạng thái & bảng hồ sơ)
    await page.goto('/admin/registrations', { waitUntil: 'networkidle' });
    await expect(page.getByRole('heading', { name: 'Hồ sơ đăng ký', level: 1 })).toBeVisible({ timeout: 20_000 });
    await expect(page.getByRole('navigation', { name: 'Lọc theo trạng thái' })).toBeVisible();
    await capture(page, 'admin-01-ho-so-tuyen-sinh.png');

    // 2. Trang nhập dữ liệu DAT
    await page.goto('/admin/dat/imports', { waitUntil: 'networkidle' });
    await expect(page.getByRole('heading', { name: 'Nhập dữ liệu DAT', level: 1 })).toBeVisible({ timeout: 20_000 });
    await capture(page, 'admin-02-dat-imports.png');

    // 3. Dashboard báo cáo Admin
    await page.goto('/admin/reports', { waitUntil: 'networkidle' });
    await expect(page.getByRole('heading', { name: 'Báo cáo', level: 1 })).toBeVisible({ timeout: 20_000 });
    // Chờ Recharts hoàn tất render SVG biểu đồ trước khi chụp
    await page.waitForTimeout(500);
    await capture(page, 'admin-03-bao-cao-dashboard.png');
  });
});
