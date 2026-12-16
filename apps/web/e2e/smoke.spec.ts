import { expect, test } from '@playwright/test';

const API = `http://localhost:${process.env.E2E_PORT || 3000}/api/public`;
const vnd = (n: number) => `${n.toLocaleString('vi-VN')}đ`;

const PAGES = [
  '/',
  '/khoa-hoc/hang-b',
  '/khoa-hoc/hang-c1',
  '/hoc-phi',
  '/lich-khai-giang',
  '/quy-dinh-moi',
  '/thi-thu',
  '/gioi-thieu',
  '/lien-he',
  '/tin-tuc',
  '/hoi-dap',
  '/dang-ky',
  '/tra-cuu',
];

for (const path of PAGES) {
  test(`${path} tải được, không lỗi, không tràn ngang trên điện thoại`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.setViewportSize({ width: 375, height: 800 });
    const response = await page.goto(path);
    expect(response?.status()).toBe(200);
    await expect(page.locator('h1')).toBeVisible();
    await expect(page.getByText('Chưa tải được dữ liệu')).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
    expect(errors).toEqual([]);
  });
}

test('học phí, đợt đóng và mốc DAT khớp với database', async ({ page, request }) => {
  const classes = await (await request.get(`${API}/courses`)).json();
  await page.goto('/hoc-phi');
  for (const c of classes) {
    for (const course of c.courses) {
      await expect(page.getByRole('cell', { name: vnd(course.tuition) }).first()).toBeVisible();
      for (const i of course.installments) {
        await expect(page.getByRole('cell', { name: vnd(i.amount) }).first()).toBeVisible();
      }
    }
  }
  await page.goto('/quy-dinh-moi');
  for (const d of classes.flatMap((c: { datRequirements: { minKm: number }[] }) => c.datRequirements)) {
    await expect(page.getByRole('cell', { name: `${d.minKm.toLocaleString('vi-VN')} km` }).first()).toBeVisible();
  }
  await expect(page.getByText('CHỜ XÁC MINH')).toHaveCount(0);
});

test('bài viết không tồn tại báo không tìm thấy', async ({ page }) => {
  await page.goto('/tin-tuc/khong-co-bai-nay');
  await expect(page.getByText('Không tìm thấy trang này')).toBeVisible();
});

test("khách thi thử được: không đăng nhập, nộp xong thấy kết quả", async ({ page }) => {
  await page.goto("/thi-thu/lam-bai?hang=B");
  await page.getByRole("button", { name: "Bắt đầu thi" }).click();
  await expect(page.getByRole("timer")).toBeVisible();
  await page.getByRole("radio").first().check();
  await page.getByRole("button", { name: "Nộp bài" }).click();
  await page.getByRole("button", { name: "Nộp bài" }).click();
  await expect(page.getByRole("heading", { name: "Kết quả thi thử hạng B" })).toBeVisible();
});

test("khách chọn bộ đề: bấm một đề là vào phòng thi", async ({ page }) => {
  await page.goto("/thi-thu/lam-bai?hang=C1&bo=1");
  await page.getByRole("button", { name: "Đề số 2", exact: true }).click();
  await expect(page.getByRole("timer")).toBeVisible();
});
