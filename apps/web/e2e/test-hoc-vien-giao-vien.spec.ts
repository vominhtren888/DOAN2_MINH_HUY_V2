import { expect, type Page, test } from '@playwright/test';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

/**
 * Kịch bản E2E đầy đủ cho 2 vai trò Học viên và Giáo viên, kèm chụp ảnh màn hình vào docs/screenshots/.
 * Chia thành các test case độc lập theo chức năng để nếu 1 tính năng lỗi API/UI thì các màn hình
 * và kiểm tra phân quyền khác vẫn chạy đầy đủ và xuất được ảnh chụp.
 *
 * Cách chạy:
 *   TEST_STUDENT_EMAIL=... TEST_TEACHER_EMAIL=... SEED_TEST_PASSWORD=... \
 *     npm run test:e2e -w web -- test-hoc-vien-giao-vien.spec.ts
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

const STUDENT_EMAIL = process.env.TEST_STUDENT_EMAIL?.trim() ?? '';
const TEACHER_EMAIL = process.env.TEST_TEACHER_EMAIL?.trim() ?? '';
const PASSWORD = process.env.SEED_TEST_PASSWORD?.trim() || readSeedPasswordFallback();

const EXPECTED_TEACHER_STUDENTS = [
  'Nguyễn Quốc Luân',
  'Lê Hoàng Yên',
  'Trần Chí Cường',
  'Phạm Văn Thịnh',
] as const;

function ensureScreenshotDir() {
  mkdirSync(SCREENSHOT_DIR, { recursive: true });
}

async function capture(page: Page, fileName: string) {
  ensureScreenshotDir();
  await page.screenshot({
    path: path.join(SCREENSHOT_DIR, fileName),
    fullPage: true,
  });
}

function attachErrorCollector(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      errors.push(`[console.error] ${msg.text()}`);
    }
  });
  page.on('pageerror', (err) => {
    errors.push(`[pageerror] ${err.message}`);
  });
  page.on('response', (res) => {
    if (res.status() >= 400 && !res.url().includes('/admin/classes')) {
      errors.push(`[HTTP ${res.status()}] ${res.request().method()} ${res.url()}`);
    }
  });
  return errors;
}

async function login(page: Page, email: string, password: string, expectedUrl: string) {
  await page.goto('/login');
  await page.getByLabel(expectedUrl.includes('/teacher') ? 'Giáo viên' : 'Học viên').check();
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Mật khẩu').fill(password);
  await page.getByRole('button', { name: 'Đăng nhập' }).click();
  await expect(page).toHaveURL(expectedUrl, { timeout: 20_000 });
  await page.waitForLoadState('networkidle');
}

test.describe('Luồng Học viên (Student Portal)', () => {
  test.skip(
    !STUDENT_EMAIL || !PASSWORD,
    'Cần đặt biến môi trường TEST_STUDENT_EMAIL và SEED_TEST_PASSWORD trước khi chạy kịch bản Học viên.',
  );

  test('HV-1: đăng nhập, chụp dashboard và kiểm tra giữ phiên khi reload (F5)', async ({ page }) => {
    test.setTimeout(60_000);
    const errors = attachErrorCollector(page);
    try {
      await login(page, STUDENT_EMAIL, PASSWORD, '/student/dashboard');
      await expect(page.getByRole('heading', { name: /^Xin chào, / })).toBeVisible({ timeout: 15_000 });
      await capture(page, 'hv-01-dashboard.png');

      await page.reload({ waitUntil: 'networkidle' });
      await expect(page).toHaveURL('/student/dashboard');
      await expect(page.getByRole('heading', { name: /^Xin chào, / })).toBeVisible({ timeout: 15_000 });
    } finally {
      if (errors.length) console.log('HV-1_DIAGNOSTICS:\n' + errors.join('\n'));
    }
  });

  test('HV-2: mở Lộ trình bộ đề, làm thử vài câu có hình ảnh, nộp bài và kiểm tra lưu tiến độ', async ({ page }) => {
    test.setTimeout(120_000);
    const errors = attachErrorCollector(page);
    try {
      await login(page, STUDENT_EMAIL, PASSWORD, '/student/dashboard');

      await page.goto('/student/exams', { waitUntil: 'networkidle' });
      await expect(page.getByRole('heading', { name: 'Thi thử', level: 1 })).toBeVisible({ timeout: 15_000 });
      await expect(page.getByRole('heading', { name: 'Lộ trình thi theo bộ đề' })).toBeVisible();

      const roadmap = page.getByRole('region', { name: /^Lộ trình hạng / }).first();
      await expect(roadmap.getByRole('heading', { name: /đạt \d+\/\d+ đề, đã làm \d+ đề/ })).toBeVisible();
      await capture(page, 'hv-02-lo-trinh-bo-de.png');

      const de1Button = roadmap.getByRole('button', { name: /^Đề số 1: / });
      await expect(de1Button).toBeVisible();
      await de1Button.click();

      await expect(page).toHaveURL(/\/student\/exams\/\d+$/, { timeout: 30_000 });
      await expect(page.getByRole('timer', { name: 'Thời gian còn lại' })).toBeVisible({ timeout: 20_000 });

      const navButtons = page.getByRole('navigation', { name: 'Lưới câu hỏi' }).getByRole('button');
      const totalQuestions = await navButtons.count();
      expect(totalQuestions).toBeGreaterThan(0);

      const nextBtn = page.getByRole('button', { name: 'Câu sau' });
      const imgLocator = page.locator('img[alt="Hình minh họa của câu hỏi"]');
      let answeredCount = 0;
      let foundImageQuestion = false;

      for (let idx = 0; idx < totalQuestions; idx++) {
        const hasImage = (await imgLocator.count()) > 0;

        if (answeredCount < 4 || (hasImage && !foundImageQuestion)) {
          const firstOption = page.locator('input[type="radio"]').first();
          await expect(firstOption).toBeVisible();
          await firstOption.check();
          answeredCount++;
        }

        if (hasImage && !foundImageQuestion) {
          await expect(imgLocator).toBeVisible();
          const loaded = await imgLocator.evaluate(
            (el) => el instanceof HTMLImageElement && el.complete && el.naturalWidth > 0,
          );
          expect(loaded, 'Hình minh họa câu hỏi phải tải thành công (naturalWidth > 0)').toBe(true);
          await capture(page, 'hv-03-phong-thi-cau-hoi-hinh-anh.png');
          foundImageQuestion = true;
        }

        if (answeredCount >= 4 && foundImageQuestion) break;

        if (idx < totalQuestions - 1 && (await nextBtn.isEnabled())) {
          await nextBtn.click();
        }
      }

      if (!foundImageQuestion) {
        await capture(page, 'hv-03-phong-thi-cau-hoi-hinh-anh.png');
      }
      expect(foundImageQuestion, 'Đề thi cần có ít nhất 1 câu hỏi kèm hình minh họa để kiểm tra ảnh').toBe(true);

      // Nộp bài (2 bước: mở hộp xác nhận -> xác nhận Nộp bài)
      await page.getByRole('button', { name: 'Nộp bài' }).click();
      await expect(page.getByText(/Nộp bài bây giờ\? Nộp rồi không sửa được\./)).toBeVisible();
      await page.getByRole('button', { name: 'Nộp bài' }).click();

      await expect(page.getByRole('heading', { name: /^Kết quả thi thử hạng / })).toBeVisible({ timeout: 20_000 });
      await page.waitForLoadState('networkidle');
      await capture(page, 'hv-04-ket-qua-thi-thu.png');

      // Kiểm tra lưu tiến độ trên Lộ trình bộ đề
      await page.goto('/student/exams', { waitUntil: 'networkidle' });
      const updatedRoadmap = page.getByRole('region', { name: /^Lộ trình hạng / }).first();
      await expect(updatedRoadmap.getByRole('button', { name: /^Đề số 1: (Đạt|Chưa đạt)$/ })).toBeVisible();
      await expect(page.getByRole('heading', { name: 'Lịch sử thi thử' })).toBeVisible();
      await expect(page.getByRole('link', { name: /đề số 1/i }).first()).toBeVisible();
    } finally {
      if (errors.length) console.log('HV-2_DIAGNOSTICS:\n' + errors.join('\n'));
    }
  });

  test('HV-3: mở Học lý thuyết, Lịch học lý thuyết & Thực hành, Học phí và chặn /admin/classes', async ({ page }) => {
    test.setTimeout(90_000);
    const errors = attachErrorCollector(page);
    try {
      await login(page, STUDENT_EMAIL, PASSWORD, '/student/dashboard');

      // Học lý thuyết
      await page.goto('/student/theory', { waitUntil: 'networkidle' });
      await expect(page.getByRole('heading', { name: 'Tra cứu câu hỏi', level: 1 })).toBeVisible({ timeout: 15_000 });
      await capture(page, 'hv-05-hoc-ly-thuyet.png');

      // Lịch học lý thuyết & Thực hành
      await page.goto('/student/schedule', { waitUntil: 'networkidle' });
      await expect(page.getByRole('heading', { name: 'Lịch học', level: 1 })).toBeVisible({ timeout: 15_000 });
      await expect(page.getByRole('heading', { name: 'Lịch lý thuyết' })).toBeVisible();
      await expect(page.getByRole('heading', { name: 'Lịch tập lái' })).toBeVisible();
      await capture(page, 'hv-06-lich-hoc.png');

      await page.goto('/student/driving-practice', { waitUntil: 'networkidle' });
      await expect(page.getByRole('heading', { name: 'Buổi đã tập', level: 1 })).toBeVisible({ timeout: 15_000 });
      await capture(page, 'hv-07-thuc-hanh.png');

      // Học phí
      await page.goto('/student/payments', { waitUntil: 'networkidle' });
      await expect(page.getByRole('heading', { name: 'Học phí', level: 1 })).toBeVisible({ timeout: 15_000 });
      await capture(page, 'hv-08-hoc-phi.png');

      // Thử truy cập trái phép /admin/classes và xác nhận bị chặn
      await page.goto('/admin/classes', { waitUntil: 'networkidle' });
      await expect(page).toHaveURL('/student/dashboard', { timeout: 15_000 });
      await expect(page.getByRole('heading', { name: 'Lớp học', level: 1 })).toHaveCount(0);
    } finally {
      if (errors.length) console.log('HV-3_DIAGNOSTICS:\n' + errors.join('\n'));
    }
  });
});

test.describe('Luồng Giáo viên (Teacher Portal)', () => {
  test.skip(
    !TEACHER_EMAIL || !PASSWORD,
    'Cần đặt biến môi trường TEST_TEACHER_EMAIL và SEED_TEST_PASSWORD trước khi chạy kịch bản Giáo viên.',
  );

  test('GV-1: đăng nhập thầy Đỗ Tấn Huỳnh, chụp dashboard và kiểm tra đủ 4 học viên phụ trách', async ({ page }) => {
    test.setTimeout(90_000);
    const errors = attachErrorCollector(page);
    try {
      await login(page, TEACHER_EMAIL, PASSWORD, '/teacher/dashboard');
      await expect(page.getByRole('heading', { name: /^Xin chào, / })).toBeVisible({ timeout: 15_000 });
      await capture(page, 'gv-01-dashboard.png');

      await page.goto('/teacher/students', { waitUntil: 'networkidle' });
      await expect(page.getByRole('heading', { name: 'Học viên của tôi', level: 1 })).toBeVisible({ timeout: 15_000 });
      for (const studentName of EXPECTED_TEACHER_STUDENTS) {
        await expect(page.getByRole('link', { name: new RegExp(studentName) })).toBeVisible();
      }
      await capture(page, 'gv-02-danh-sach-hoc-vien.png');
    } finally {
      if (errors.length) console.log('GV-1_DIAGNOSTICS:\n' + errors.join('\n'));
    }
  });

  test('GV-2: mở Lịch dạy, màn hình quản lý DAT (chỉ đọc) và chặn /admin/classes', async ({ page }) => {
    test.setTimeout(90_000);
    const errors = attachErrorCollector(page);
    try {
      await login(page, TEACHER_EMAIL, PASSWORD, '/teacher/dashboard');

      // Lịch dạy
      await page.goto('/teacher/schedule', { waitUntil: 'networkidle' });
      await expect(page.getByRole('heading', { name: 'Lịch dạy thực hành', level: 1 })).toBeVisible({ timeout: 15_000 });
      await expect(page.getByRole('heading', { name: 'Lịch dạy lý thuyết' })).toBeVisible();
      await expect(page.getByRole('heading', { name: 'Đăng ký lịch rảnh, báo bận' })).toBeVisible();
      await capture(page, 'gv-03-lich-day.png');

      // Màn hình theo dõi DAT (chỉ kiểm tra hiển thị, không tạo dữ liệu rác)
      await page.goto('/teacher/dat', { waitUntil: 'networkidle' });
      await expect(page.getByRole('heading', { name: 'Tiến độ DAT học viên', level: 1 })).toBeVisible({
        timeout: 15_000,
      });
      await expect(page.getByRole('columnheader', { name: 'Học viên' })).toBeVisible();
      await expect(page.getByRole('columnheader', { name: 'Km đã xác minh' })).toBeVisible();
      await expect(page.getByRole('columnheader', { name: 'Nhập tay' })).toBeVisible();
      await capture(page, 'gv-04-quan-ly-dat.png');

      // Thử truy cập trái phép /admin/classes và xác nhận bị chặn
      await page.goto('/admin/classes', { waitUntil: 'networkidle' });
      await expect(page).toHaveURL('/teacher/dashboard', { timeout: 15_000 });
      await expect(page.getByRole('heading', { name: 'Lớp học', level: 1 })).toHaveCount(0);
    } finally {
      if (errors.length) console.log('GV-2_DIAGNOSTICS:\n' + errors.join('\n'));
    }
  });
});
