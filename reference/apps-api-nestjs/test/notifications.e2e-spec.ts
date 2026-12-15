import { jest } from '@jest/globals';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import bcrypt from 'bcrypt';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

// Dữ liệu TEST trong bộ nhớ, không đụng database thật, không gửi email (không có SMTP_HOST)
const PASSWORD = 'mat-khau-TEST-123';
const KHOA_VAI_TRO = ['ADMIN', 'CONSULTANT', 'ACCOUNTANT', 'TEACHER', 'STUDENT'] as const;
type Role = (typeof KHOA_VAI_TRO)[number];

// Ghi danh 1: học viên user 5, GV user 4. Ghi danh 2: học viên user 6, GV user 7.
const enrollments = [
  { id: 1, studentUserId: 5, teacherUserId: 4 },
  { id: 2, studentUserId: 6, teacherUserId: 7 },
];
const matchEnrollment = (e: (typeof enrollments)[number], where: any): boolean =>
  Object.entries<any>(where ?? {}).every(([key, value]) => {
    if (key === 'AND') return value.every((w: any) => matchEnrollment(e, w));
    if (key === 'id') return value.in.includes(e.id);
    if (key === 'assignments') return e.teacherUserId === value.some.teacher.userId;
    if (key === 'student') return e.studentUserId === value.userId;
    return true;
  });

describe('Thông báo và CMS (e2e)', () => {
  let app: INestApplication<App>;
  let users: any[];
  let recipients: any[];
  const auditLog = jest.fn<(args: any) => Promise<unknown>>();
  const byWhere = (where: any) => users.find((u) => u.id === where.id || u.email === where.email) ?? null;
  const matchRecipient = (r: any, where: any) =>
    Object.entries<any>(where).every(([key, value]) => r[key] === value);

  const prisma: any = {
    $transaction: (fn: (tx: unknown) => unknown) => fn(prisma),
    auditLog: { create: auditLog },
    user: {
      findUnique: async ({ where }: any) => byWhere(where),
      findUniqueOrThrow: async ({ where }: any) => byWhere(where),
      findMany: async ({ where }: any) =>
        users.filter((u) => u.isActive && (!where.id || where.id.in.includes(u.id)) && (!where.role || u.role === where.role)),
    },
    enrollment: {
      findMany: async ({ where }: any) =>
        enrollments
          .filter((e) => matchEnrollment(e, where))
          .map((e) => ({ id: e.id, student: { userId: e.studentUserId, user: { name: `TEST HV ${e.studentUserId}` } } })),
    },
    trainingClass: { findMany: async () => [] },
    notification: { create: async () => ({ id: 1 }) },
    notificationRecipient: {
      createMany: async ({ data }: any) => {
        recipients.push(...data.map((d: any) => ({ readAt: null, ...d })));
        return { count: data.length };
      },
      count: async ({ where }: any) => recipients.filter((r) => matchRecipient(r, where)).length,
      findMany: async ({ where }: any) => recipients.filter((r) => matchRecipient(r, where)),
      updateMany: async ({ where, data }: any) => {
        const rows = recipients.filter((r) => matchRecipient(r, where));
        for (const r of rows) Object.assign(r, data);
        return { count: rows.length };
      },
    },
    category: { create: jest.fn(), findMany: async () => [] },
  };

  beforeEach(async () => {
    const passwordHash = await bcrypt.hash(PASSWORD, 4);
    users = [
      ...KHOA_VAI_TRO.map((role, i) => ({ id: i + 1, email: `${role.toLowerCase()}@minhhuy.test`, name: `TEST ${role}`, role, isActive: true, passwordHash })),
      { id: 6, email: 'hv6@minhhuy.test', name: 'TEST HV 6', role: 'STUDENT', isActive: true, passwordHash },
      { id: 7, email: 'gv7@minhhuy.test', name: 'TEST GV 7', role: 'TEACHER', isActive: true, passwordHash },
    ];
    recipients = [];
    auditLog.mockClear();
    prisma.category.create.mockClear();
    const fixture = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue(prisma)
      .compile();
    app = fixture.createNestApplication();
    await app.init();
  });

  afterEach(() => app.close());

  const server = () => request(app.getHttpServer());
  const as = async (role: Role) => {
    const res = await server()
      .post('/api/auth/login')
      .send({ email: `${role.toLowerCase()}@minhhuy.test`, password: PASSWORD })
      .expect(200);
    return res.headers['set-cookie'][0].split(';')[0];
  };
  const send = (cookie: string, body: object) =>
    server().post('/api/notifications').set('Cookie', cookie).send({ title: 'TEST thông báo', body: 'TEST nội dung', ...body });

  it('giáo viên chỉ gửi được cho học viên mình phụ trách', async () => {
    const teacher = await as('TEACHER');
    await send(teacher, { target: 'STUDENTS', enrollmentIds: [1] }).expect(201);
    expect(recipients.map((r) => r.userId)).toEqual([5]);
    await send(teacher, { target: 'STUDENTS', enrollmentIds: [1, 2] }).expect(403);
    await send(teacher, { target: 'ALL' }).expect(403);
    await send(teacher, { target: 'ROLE', role: 'STUDENT' }).expect(403);
    expect(recipients).toHaveLength(1);
  });

  it('Admin gửi toàn hệ thống hoặc theo vai trò; học viên, kế toán không gửi được', async () => {
    const admin = await as('ADMIN');
    await send(admin, { target: 'ROLE', role: 'STUDENT' }).expect(201);
    expect(recipients.map((r) => r.userId).sort((a, b) => a - b)).toEqual([5, 6]);
    expect(recipients.every((r) => r.emailStatus === 'SKIPPED')).toBe(true);
    await send(await as('STUDENT'), { target: 'ALL' }).expect(403);
    await send(await as('ACCOUNTANT'), { target: 'ALL' }).expect(403);
  });

  it('mỗi người chỉ đọc và đánh dấu thông báo của mình', async () => {
    await send(await as('ADMIN'), { target: 'ROLE', role: 'STUDENT' }).expect(201);
    const student = await as('STUDENT');
    expect((await server().get('/api/notifications/unread-count').set('Cookie', student).expect(200)).body.count).toBe(1);
    await server().post('/api/notifications/1/read').set('Cookie', student).expect(204);
    expect(recipients.find((r) => r.userId === 5).readAt).not.toBeNull();
    expect(recipients.find((r) => r.userId === 6).readAt).toBeNull();
    const me = await server().get('/api/notifications/me').set('Cookie', student).expect(200);
    expect(me.body.unread).toBe(0);
  });

  it('CMS, nhật ký, báo cáo chỉ dành cho ADMIN', async () => {
    for (const role of ['CONSULTANT', 'ACCOUNTANT', 'TEACHER', 'STUDENT'] as const) {
      const cookie = await as(role);
      await server().post('/api/admin/cms/categories').set('Cookie', cookie).send({ slug: 'tin-test', name: 'TEST' }).expect(403);
      await server().put('/api/admin/cms/settings').set('Cookie', cookie).send({ hotline: '0900000000' }).expect(403);
      await server().get('/api/admin/audit-logs').set('Cookie', cookie).expect(403);
      await server().get('/api/reports/admin').set('Cookie', cookie).expect(403);
    }
    expect(prisma.category.create).not.toHaveBeenCalled();
  });
});
