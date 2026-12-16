import { expect, test } from '@playwright/test';

// Mỗi GET quản trị phải trả 403 cho vai trò ngoài danh sách (ma trận @VaiTro của API NestJS cũ).
// RLS chỉ lọc dòng nên thiếu kiểm vai trò sẽ ra 200 mảng rỗng hoặc dòng của chính mình.
const password = process.env.SEED_TEST_PASSWORD?.trim() ?? '';
const A = ['ADMIN'];
const GET: [string, string[]][] = [
  ['users', A],
  ['admissions/registrations', ['ADMIN', 'CONSULTANT']],
  ['admissions/registrations/980000', ['ADMIN', 'CONSULTANT']],
  ['admissions/registrations/980000/documents', ['ADMIN', 'CONSULTANT']],
  ['admissions/classes', A],
  ['admissions/intakes', A],
  ['admissions/consultations', ['ADMIN', 'CONSULTANT']],
  ['admin/payments', ['ADMIN', 'ACCOUNTANT']],
  ['admin/payments/debts', ['ADMIN', 'ACCOUNTANT']],
  ['admin/payments/fee-plans', ['ADMIN', 'ACCOUNTANT']],
  ['payments/registrations/980000', ['ADMIN', 'ACCOUNTANT']],
  ['admin/fees', ['ADMIN', 'ACCOUNTANT']],
  ['admin/reminders/tuition-alerts', ['ADMIN', 'ACCOUNTANT']],
  ['admin/extra-bookings', A],
  ['admin/teachers', A],
  ['admin/assignments', A],
  ['admin/teacher-requests', A],
  ['admin/teacher-availabilities', A],
  ['admin/practice/schedules', A],
  ['admin/theory-schedules', A],
  ['admin/exam-sessions', A],
  ['admin/exam-sessions/1', A],
  ['admin/dat/providers', A],
  ['admin/dat/devices', A],
  ['admin/dat/imports', A],
  ['admin/dat/sessions', A],
  ...['categories', 'posts', 'posts/1', 'faqs', 'settings', 'dat-requirements'].map((p): [string, string[]] => [`admin/cms/${p}`, A]),
  ['admin/questions', A],
  ['admin/modules', A],
  ['admin/modules/1/lessons', A],
  ['admin/exam-configs', A],
  ['admin/exam-results', A],
  ['admin/exam-results/1', A],
  ['admin/audit-logs', A],
  ['admin/audit-logs/filters', A],
  ['reports/admin', A],
  ['reports/dashboard', ['ADMIN', 'CONSULTANT', 'ACCOUNTANT']],
  ['notifications/targets', ['ADMIN', 'TEACHER']],
  ['notifications/sent', ['ADMIN', 'TEACHER']],
  ['vehicles', ['ADMIN', 'TEACHER']],
];

for (const [role, email] of [
  ['CONSULTANT', 'tuvan@minhhuy.test'],
  ['ACCOUNTANT', 'ketoan@minhhuy.test'],
  ['TEACHER', 'giaovien@minhhuy.test'],
  ['STUDENT', process.env.TEST_STUDENT_EMAIL ?? ''],
]) {
  test(`${role}: GET quản trị ngoài quyền trả 403`, async ({ request }) => {
    expect((await request.post('/api/auth/login', { data: { email, password } })).status()).toBe(200);
    const sai: string[] = [];
    for (const [path, roles] of GET) {
      if (roles.includes(role)) continue;
      const status = (await request.get(`/api/${path}`)).status();
      if (status !== 403) sai.push(`${status} /api/${path}`);
    }
    expect(sai).toEqual([]);
  });
}

test('đăng xuất xóa sạch cookie phiên Supabase, kể cả khi token đã hỏng', async ({ request }) => {
  const phien = async () => (await request.storageState()).cookies.filter((c) => /^sb-.+-auth-token/.test(c.name));
  expect((await request.post('/api/auth/login', { data: { email: 'admin@minhhuy.test', password } })).status()).toBe(200);
  expect(await phien()).not.toEqual([]);
  expect((await request.post('/api/auth/logout')).status()).toBe(204);
  expect(await phien()).toEqual([]);
  expect((await request.get('/api/auth/me')).status()).toBe(401);
  const hong = await request.post('/api/auth/logout', { headers: { cookie: 'sb-127-auth-token=hong' } });
  expect(hong.status()).toBe(204);
  expect(hong.headers()['set-cookie']).toContain('sb-127-auth-token=;');
});
