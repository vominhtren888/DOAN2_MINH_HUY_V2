import { expect, test } from '@playwright/test';

const password = process.env.SEED_TEST_PASSWORD?.trim() ?? '';

// Chặn lời gọi ghi: e2e chạy trên database thật, không tạo hồ sơ giả trong đó
test('đăng ký khóa học: phải đồng ý mới gửi, nhận mã đăng ký', async ({ page }) => {
  let sent: Record<string, unknown> | undefined;
  await page.route('**/api/public/registrations', async (route) => {
    sent = route.request().postDataJSON();
    await route.fulfill({ status: 201, json: { code: 'MHTEST2345', emailQueued: false } });
  });
  await page.goto('/khoa-hoc/hang-c1');
  await page.getByRole('link', { name: 'Đăng ký hạng C1' }).click();
  await expect(page.getByRole('radio', { name: 'Hạng C1' })).toBeChecked();
  await page.getByRole('button', { name: 'Đăng ký khóa học' }).click();
  await page.getByLabel('Họ và tên').fill('Người Thử');
  await page.getByLabel('Ngày sinh').fill('2000-01-01');
  await page.getByLabel('Số điện thoại').fill('0900000000');
  await page.getByLabel('Số CCCD').fill('001200012345');
  await page.getByLabel('Địa chỉ').fill('Địa chỉ TEST');
  await page.getByRole('button', { name: 'Gửi đăng ký' }).click();
  expect(sent).toBeUndefined();
  await page.getByRole('checkbox', { name: /Tôi đồng ý/ }).check();
  await page.getByRole('button', { name: 'Gửi đăng ký' }).click();
  await expect(page.getByText('MHTEST2345')).toBeVisible();
  expect(sent).toMatchObject({ licenseClassCode: 'C1', transmission: 'MANUAL', consent: true });
  expect(sent).not.toHaveProperty('email');
});

test('tra cứu mã không tồn tại báo không tìm thấy', async ({ page }) => {
  await page.goto('/tra-cuu');
  await page.getByLabel('Mã đăng ký').fill('MH22222222');
  await page.getByLabel('Số điện thoại').fill('0900000000');
  await page.getByRole('button', { name: 'Tra cứu' }).click();
  await expect(page.getByText('Không tìm thấy hồ sơ')).toBeVisible();
});

test('tư vấn viên mở được danh sách hồ sơ và lọc theo trạng thái', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('Tư vấn viên').check();
  await page.getByLabel('Email').fill('tuvan@minhhuy.test');
  await page.getByLabel('Mật khẩu').fill(password);
  await page.getByRole('button', { name: 'Đăng nhập' }).click();
  await page.getByRole('link', { name: 'Hồ sơ đăng ký' }).click();
  const filters = page.getByRole('navigation', { name: 'Lọc theo trạng thái' }).getByRole('link');
  await expect(filters).toHaveCount(9);
  await filters.filter({ hasText: 'Đã duyệt' }).click();
  await expect(page).toHaveURL('/admin/registrations?status=APPROVED');
  await expect(page.getByRole('heading', { name: 'Yêu cầu tư vấn' })).toBeVisible();
});

test('lọc "Chỉ khách cần gọi hôm nay" chỉ hiện hồ sơ đến hạn gọi lại', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('Tư vấn viên').check();
  await page.getByLabel('Email').fill('tuvan@minhhuy.test');
  await page.getByLabel('Mật khẩu').fill(password);
  await page.getByRole('button', { name: 'Đăng nhập' }).click();
  await page.getByRole('link', { name: 'Hồ sơ đăng ký' }).click();
  // Hai hồ sơ [TEST] do scripts/chuan-bi-e2e.mjs dựng
  const hen = (id: number, nextCallbackAt: string | null) =>
    page.request.patch(`/api/admissions/registrations/${id}/lead`, { data: { nextCallbackAt } });
  expect((await hen(980001, new Date().toISOString())).ok()).toBe(true);
  expect((await hen(980002, null)).ok()).toBe(true);
  try {
    await page.goto('/admin/registrations');
    await expect(page.getByRole('link', { name: 'MHE2E00002' })).toBeVisible();
    await page.getByLabel('Chỉ khách cần gọi hôm nay').check();
    await page.getByRole('button', { name: 'Lọc' }).click();
    await expect(page.getByRole('link', { name: 'MHE2E00001' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'MHE2E00002' })).toBeHidden();
    // API nhận cả hai tên tham số
    for (const q of ['denHanGoiLai=true', 'callbackDue=true']) {
      const ma = JSON.stringify(await (await page.request.get(`/api/admissions/registrations?${q}`)).json());
      expect(ma, q).toContain('MHE2E00001');
      expect(ma, q).not.toContain('MHE2E00002');
    }
  } finally {
    await hen(980001, null);
  }
});
