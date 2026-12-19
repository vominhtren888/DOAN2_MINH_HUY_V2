import { expect, type Page, test } from '@playwright/test';

// Dùng 5 tài khoản TEST do seed tạo; truyền mật khẩu qua SEED_TEST_PASSWORD
const password = process.env.SEED_TEST_PASSWORD?.trim() ?? '';

// Học viên đã đóng đủ Đợt 1 (BR27); test_hocvien@gmail.com không có hồ sơ nên luôn chờ kích hoạt
const studentEmail = process.env.TEST_STUDENT_EMAIL?.trim() ?? '';

async function login(page: Page, email: string, secret = password) {
  await page.goto('/login');
  const label =
    /student|hocvien/.test(email) || email === studentEmail
      ? 'Học viên'
      : /teacher|giaovien/.test(email)
        ? 'Giáo viên'
        : /tuvan|consultant/.test(email)
          ? 'Tư vấn viên'
          : /ketoan|accountant/.test(email)
            ? 'Kế toán'
            : 'Quản trị';
  await page.getByLabel(label).check();
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Mật khẩu').fill(secret);
  await page.getByRole('button', { name: 'Đăng nhập' }).click();
}

test('chưa đăng nhập vào khu vực riêng thì về trang đăng nhập', async ({ page }) => {
  for (const path of ['/admin/users', '/teacher', '/student', '/account/password']) {
    await page.goto(path);
    await expect(page).toHaveURL('/login');
  }
});

test('sai mật khẩu hiện thông báo', async ({ page }) => {
  await login(page, 'khong_co@minhhuy.test', 'sai-mat-khau');
  await expect(page.getByRole('alert').filter({ hasText: 'không đúng' })).toBeVisible();
});

test('admin thấy danh sách tài khoản, cookie không đọc được từ trang', async ({ page }) => {
  await login(page, 'admin@minhhuy.test');
  await expect(page).toHaveURL('/admin');
  await page.getByRole('link', { name: 'Tài khoản' }).click();
  await expect(page.getByRole('cell', { name: 'test_hocvien@gmail.com' })).toBeVisible();
  expect(await page.evaluate(() => document.cookie)).not.toContain('mh_token');
  await page.getByRole('button', { name: 'Đăng xuất' }).click();
  await expect(page).toHaveURL('/login');
});

for (const [email, home] of [
  ['giaovien@minhhuy.test', '/teacher/dashboard'],
  // Chưa kích hoạt: mọi trang học viên (kể cả /admin bị đẩy về) dừng ở Học phí
  ['test_hocvien@gmail.com', '/student/payments'],
]) {
  test(`${home}: đúng khu vực của mình, không vào được trang quản trị`, async ({ page }) => {
    await login(page, email);
    await expect(page).toHaveURL(home);
    await expect(page.getByRole('link', { name: 'Tài khoản', exact: true })).toHaveCount(0);
    await page.goto('/admin/users');
    await expect(page).toHaveURL(home);
    expect((await page.request.get('/api/users')).status()).toBe(403);
  });
}

test('học viên thấy câu hay sai, lịch sử; mở phòng thi khách thì về cổng học viên', async ({ page }) => {
  test.skip(!studentEmail, 'Cần TEST_STUDENT_EMAIL: học viên đã đóng đủ Đợt 1');
  await login(page, studentEmail);
  await expect(page).toHaveURL('/student/dashboard');
  // Chờ trang sau đăng nhập tải xong, tránh hai lượt điều hướng đè nhau.
  await page.waitForLoadState('networkidle');
  await page.goto('/thi-thu/lam-bai?hang=B');
  await expect(page).toHaveURL('/student/exams');
  await expect(page.getByRole('heading', { name: 'Thi thử', level: 1 })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Ôn các câu hay làm sai' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Lịch sử thi thử' })).toBeVisible();
  await page.screenshot({ path: 'test-results/hoc-vien-thi-thu.png', fullPage: true });
});

test('đúng tài khoản nhưng chọn sai vai trò thì báo lỗi và ở lại trang đăng nhập', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('Giáo viên').check();
  await page.getByLabel('Email').fill('test_hocvien@gmail.com');
  await page.getByLabel('Mật khẩu').fill(password);
  await page.getByRole('button', { name: 'Đăng nhập' }).click();
  await expect(page.getByText('không thuộc vai trò đã chọn')).toBeVisible();
  await expect(page).toHaveURL('/login');

  // Tư vấn viên chọn nhầm Quản trị cũng phải bị từ chối
  await page.getByLabel('Quản trị').check();
  await page.getByLabel('Email').fill('tuvan@minhhuy.test');
  await page.getByLabel('Mật khẩu').fill(password);
  await page.getByRole('button', { name: 'Đăng nhập' }).click();
  await expect(page.getByText('không thuộc vai trò đã chọn')).toBeVisible();
  await expect(page).toHaveURL('/login');
});
