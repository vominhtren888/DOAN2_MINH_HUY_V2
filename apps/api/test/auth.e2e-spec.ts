import { jest } from '@jest/globals';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import bcrypt from 'bcrypt';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { KichHoatService } from '../src/xac-thuc/kich-hoat.js';
import { DA_KICH_HOAT } from './kich-hoat-gia.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

// Dữ liệu TEST trong bộ nhớ, không đụng database thật
const PASSWORD = 'mat-khau-TEST-123';
const KHOA_VAI_TRO = [
  'ADMIN',
  'CONSULTANT',
  'ACCOUNTANT',
  'TEACHER',
  'STUDENT',
] as const;
type Role = (typeof KHOA_VAI_TRO)[number];

// Ghi danh 1: học viên 5, giáo viên 4. Ghi danh 2: học viên khác (6), giáo viên khác (7)
const enrollments = [
  { id: 1, studentUserId: 5, teacherUserId: 4 },
  { id: 2, studentUserId: 6, teacherUserId: 7 },
];

// Hiểu đúng hai điều kiện lọc mà phamViGhiDanh tạo ra; điều kiện lạ thì không khớp gì
const matches = (row: (typeof enrollments)[number], where: any): boolean => {
  if (where.AND) return where.AND.every((w: any) => matches(row, w));
  return Object.entries<any>(where).every(([key, value]) => {
    if (key === 'id') return row.id === value;
    if (key === 'student') return row.studentUserId === value.userId;
    if (key === 'assignments')
      return (
        value.some.endedAt === null &&
        row.teacherUserId === value.some.teacher.userId
      );
    return false;
  });
};

describe('Đăng nhập và phân quyền (e2e)', () => {
  let app: INestApplication<App>;
  let users: any[];
  const auditLog = jest.fn<(args: any) => Promise<unknown>>();
  const byWhere = (where: any) =>
    users.find((u) => u.id === where.id || u.email === where.email) ?? null;

  const prisma: any = {
    $transaction: (fn: (tx: unknown) => unknown) => fn(prisma),
    auditLog: { create: auditLog },
    user: {
      findUnique: async ({ where }: any) => byWhere(where),
      findUniqueOrThrow: async ({ where }: any) => byWhere(where),
      findMany: async () => [],
      create: async ({ data }: any) => ({ id: 99, role: data.role }),
      update: async ({ where, data }: any) =>
        Object.assign(byWhere(where), data),
      updateMany: async ({ where, data }: any) => {
        const user = byWhere(where);
        if (user) Object.assign(user, data);
        return { count: user ? 1 : 0 };
      },
    },
    enrollment: {
      findMany: async ({ where }: any) =>
        enrollments.filter((row) => matches(row, where)),
      findFirst: async ({ where }: any) =>
        enrollments.find((row) => matches(row, where)) ?? null,
    },
  };

  // Mỗi test một app mới để bộ đếm giới hạn đăng nhập không dồn sang nhau
  beforeEach(async () => {
    const passwordHash = await bcrypt.hash(PASSWORD, 4);
    users = KHOA_VAI_TRO.map((role, i) => ({
      id: i + 1,
      email: `${role.toLowerCase()}@minhhuy.test`,
      name: `TEST ${role}`,
      role,
      isActive: true,
      passwordHash,
    }));
    auditLog.mockClear();
    const fixture = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue(prisma)
      .overrideProvider(KichHoatService)
      .useValue(DA_KICH_HOAT)
      .compile();
    app = fixture.createNestApplication();
    await app.init();
  });

  afterEach(() => app.close());

  const server = () => request(app.getHttpServer());
  const login = (email: string, password = PASSWORD, portal?: string) =>
    server().post('/api/auth/login').send({ email, password, portal });
  const as = async (role: Role) => {
    const res = await login(`${role.toLowerCase()}@minhhuy.test`).expect(200);
    return res.headers['set-cookie'][0].split(';')[0];
  };

  it('cookie phiên là HttpOnly, SameSite, không trả mật khẩu', async () => {
    const res = await login(' ADMIN@minhhuy.test ').expect(200);
    const cookie = res.headers['set-cookie'][0];
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/SameSite=Lax/);
    expect(JSON.stringify(res.body)).not.toMatch(/password/i);
    expect(auditLog.mock.calls[0][0].data.action).toBe('LOGIN');
  });

  it.each([
    ['get', '/api/auth/me'],
    ['get', '/api/users'],
    ['post', '/api/users'],
    ['patch', '/api/users/5/status'],
    ['post', '/api/users/5/reset-password'],
    ['get', '/api/enrollments'],
    ['get', '/api/enrollments/1'],
  ] as const)('chưa đăng nhập: %s %s trả 401', (method, path) =>
    server()[method](path).expect(401),
  );

  it('token giả trả 401', () =>
    server()
      .get('/api/auth/me')
      .set('Cookie', 'mh_token=eyJhbGciOiJub25lIn0.eyJzdWIiOjF9.')
      .expect(401));

  it.each(['CONSULTANT', 'ACCOUNTANT', 'TEACHER', 'STUDENT'] as const)(
    '%s không được quản lý tài khoản (403)',
    async (role) => {
      const cookie = await as(role);
      await server().get('/api/users').set('Cookie', cookie).expect(403);
      await server()
        .post('/api/users')
        .set('Cookie', cookie)
        .send({ role: 'ADMIN' })
        .expect(403);
      await server()
        .patch('/api/users/1/status')
        .set('Cookie', cookie)
        .send({ isActive: false })
        .expect(403);
      await server()
        .post('/api/users/1/reset-password')
        .set('Cookie', cookie)
        .send({ password: PASSWORD })
        .expect(403);
    },
  );

  it.each(['CONSULTANT', 'ACCOUNTANT'] as const)(
    '%s không xem được hồ sơ đào tạo (403)',
    async (role) => {
      const cookie = await as(role);
      await server()
        .get('/api/enrollments/1')
        .set('Cookie', cookie)
        .expect(403);
    },
  );

  it.each(['STUDENT', 'TEACHER'] as const)(
    '%s chỉ thấy bản ghi của mình, đổi ID trả 403',
    async (role) => {
      const cookie = await as(role);
      const list = await server()
        .get('/api/enrollments')
        .set('Cookie', cookie)
        .expect(200);
      expect(list.body.map((e: any) => e.id)).toEqual([1]);
      await server()
        .get('/api/enrollments/1')
        .set('Cookie', cookie)
        .expect(200);
      await server()
        .get('/api/enrollments/2')
        .set('Cookie', cookie)
        .expect(403);
      await server()
        .get('/api/enrollments/999')
        .set('Cookie', cookie)
        .expect(403);
    },
  );

  it('chọn đúng vai trò thì vào được; chọn sai vai trò thì 403 và không có cookie phiên', async () => {
    await login('student@minhhuy.test', PASSWORD, 'STUDENT').expect(200);
    await login('teacher@minhhuy.test', PASSWORD, 'TEACHER').expect(200);
    for (const role of ['admin', 'consultant', 'accountant']) await login(`${role}@minhhuy.test`, PASSWORD, 'STAFF').expect(200);
    for (const [email, portal] of [
      ['student@minhhuy.test', 'TEACHER'],
      ['teacher@minhhuy.test', 'STAFF'],
      ['admin@minhhuy.test', 'STUDENT'],
      ['consultant@minhhuy.test', 'TEACHER'],
    ]) {
      const res = await login(email, PASSWORD, portal).expect(403);
      expect(res.headers['set-cookie']).toBeUndefined();
    }
    await login('admin@minhhuy.test', PASSWORD, 'KHAC').expect(400);
    // Sai mật khẩu vẫn là 401 dù chọn vai trò nào
    await login('admin@minhhuy.test', 'sai-mat-khau', 'STAFF').expect(401);
  });

  it('sai mật khẩu, email lạ và tài khoản khóa trả cùng một 401', async () => {
    users[4].isActive = false;
    const bodies = [
      await login('admin@minhhuy.test', 'sai-mat-khau').expect(401),
      await login('khong-co@minhhuy.test').expect(401),
      await login('student@minhhuy.test').expect(401),
    ].map((r) => r.body);
    expect(new Set(bodies.map((b) => b.message)).size).toBe(1);
    expect(auditLog.mock.calls.map((c) => c[0].data.action)).toEqual([
      'LOGIN_FAILED',
      'LOGIN_FAILED',
      'LOGIN_FAILED',
    ]);
  });

  it('quá 5 lần một phút cho một email trả 429', async () => {
    for (let i = 0; i < 5; i++)
      await login('admin@minhhuy.test', 'sai').expect(401);
    await login('ADMIN@minhhuy.test').expect(429);
    await login('teacher@minhhuy.test').expect(200);
  });

  it('khóa tài khoản làm phiên đang mở mất hiệu lực', async () => {
    const student = await as('STUDENT');
    const admin = await as('ADMIN');
    await server()
      .patch('/api/users/5/status')
      .set('Cookie', admin)
      .send({ isActive: false })
      .expect(204);
    await server().get('/api/auth/me').set('Cookie', student).expect(401);
    expect(auditLog.mock.calls.at(-1)![0].data.action).toBe('LOCK_USER');
  });

  it('đặt lại mật khẩu đăng xuất phiên cũ, nhật ký không chứa mật khẩu', async () => {
    const student = await as('STUDENT');
    const admin = await as('ADMIN');
    await server()
      .post('/api/users/5/reset-password')
      .set('Cookie', admin)
      .send({ password: 'mat-khau-moi-TEST' })
      .expect(204);
    await server().get('/api/auth/me').set('Cookie', student).expect(401);
    await login('student@minhhuy.test', 'mat-khau-moi-TEST').expect(200);
    expect(JSON.stringify(auditLog.mock.calls)).not.toMatch(/mat-khau|\$2b\$/);
  });

  it('tự đổi mật khẩu: sai mật khẩu cũ bị chặn, đúng thì phiên mới dùng được', async () => {
    const old = await as('TEACHER');
    const change = (currentPassword: string) =>
      server()
        .post('/api/auth/change-password')
        .set('Cookie', old)
        .send({ currentPassword, newPassword: 'mat-khau-moi-TEST' });
    await change('sai').expect(400);
    const res = await change(PASSWORD).expect(204);
    await server().get('/api/auth/me').set('Cookie', old).expect(401);
    await server()
      .get('/api/auth/me')
      .set('Cookie', res.headers['set-cookie'][0].split(';')[0])
      .expect(200);
  });

  it('Admin tạo tài khoản: học viên phải dùng Gmail, mật khẩu đủ dài', async () => {
    const cookie = await as('ADMIN');
    const create = (body: object) =>
      server()
        .post('/api/users')
        .set('Cookie', cookie)
        .send({
          email: 'moi_test@gmail.com',
          name: 'TEST mới',
          role: 'STUDENT',
          password: PASSWORD,
          ...body,
        });
    await create({}).expect(201);
    await create({ email: 'a@minhhuy.test' }).expect(400);
    await create({ password: '123' }).expect(400);
    await create({ role: 'STAFF' }).expect(400);
  });

  it('Admin không tự khóa được mình', async () => {
    const cookie = await as('ADMIN');
    await server()
      .patch('/api/users/1/status')
      .set('Cookie', cookie)
      .send({ isActive: false })
      .expect(400);
  });
});
