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

// Prisma giả, dữ liệu TEST trong bộ nhớ. Phủ /api/student/* và /api/teacher/requests (+ duyệt của Admin).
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
    if (key === 'id') return value === e.id;
    if (key === 'assignments') return e.teacherUserId === value.some.teacher.userId;
    if (key === 'student') return e.studentUserId === value.userId;
    return true; // registration.course...: bài học thử đều đúng hạng B
  });

describe('Cổng học viên và yêu cầu giáo viên (e2e)', () => {
  let app: INestApplication<App>;
  let users: any[];
  let requests: any[];
  const upsert = jest.fn<(args: any) => Promise<unknown>>();
  const ghiNhatKy = jest.fn<(args: any) => Promise<unknown>>();
  const byWhere = (where: any) => users.find((u) => u.id === where.id || u.email === where.email) ?? null;

  const prisma: any = {
    $transaction: (fn: (tx: unknown) => unknown) => fn(prisma),
    auditLog: { create: ghiNhatKy },
    user: { findUnique: async ({ where }: any) => byWhere(where), findUniqueOrThrow: async ({ where }: any) => byWhere(where) },
    enrollment: {
      findFirst: async ({ where }: any) => {
        const e = enrollments.find((x) => matchEnrollment(x, where));
        return e ? { id: e.id } : null;
      },
      findMany: async ({ where }: any) =>
        enrollments
          .filter((e) => matchEnrollment(e, where))
          .map((e) => ({
            id: e.id,
            status: 'ACTIVE',
            class: null,
            registration: { course: { licenseClassCode: 'B', transmission: 'MANUAL' } },
            assignments: [],
            schedules: [],
            progress: [],
          })),
    },
    learningModule: {
      findMany: async () => [{ id: 1, title: 'Chương 1', lessons: [{ id: 1, title: 'a' }, { id: 2, title: 'b' }, { id: 3, title: 'c' }] }],
    },
    lesson: {
      findFirst: async ({ where }: any) => (where.id === 100 ? { module: { licenseClassCode: null } } : null),
    },
    practiceSession: { findMany: async () => [] },
    studentLessonProgress: { findUnique: async () => null, upsert },
    teacherRequest: {
      create: async ({ data }: any) => {
        const row = { id: requests.length + 1, status: 'PENDING', ...data };
        requests.push(row);
        return { id: row.id };
      },
      findMany: async ({ where }: any) =>
        requests.filter((r) => !where?.requestedById || r.requestedById === where.requestedById),
      updateMany: async ({ where, data }: any) => {
        const rows = requests.filter((r) => r.id === where.id && r.status === where.status);
        rows.forEach((r) => Object.assign(r, data));
        return { count: rows.length };
      },
    },
  };

  beforeEach(async () => {
    const passwordHash = await bcrypt.hash(PASSWORD, 4);
    users = KHOA_VAI_TRO.map((role, i) => ({ id: i + 1, email: `${role.toLowerCase()}@minhhuy.test`, name: `TEST ${role}`, role, isActive: true, passwordHash }));
    requests = [];
    upsert.mockClear();
    ghiNhatKy.mockClear();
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
  const as = async (role: Role) => {
    const res = await server().post('/api/auth/login').send({ email: `${role.toLowerCase()}@minhhuy.test`, password: PASSWORD }).expect(200);
    return res.headers['set-cookie'][0].split(';')[0];
  };

  describe('/api/student/*', () => {
    it('chưa đăng nhập 401; vai trò khác học viên 403', async () => {
      await server().get('/api/student/overview').expect(401);
      for (const role of ['ADMIN', 'CONSULTANT', 'ACCOUNTANT', 'TEACHER'] as const) {
        const cookie = await as(role);
        await server().get('/api/student/overview').set('Cookie', cookie).expect(403);
        await server().get('/api/student/theory').set('Cookie', cookie).expect(403);
        await server().get('/api/student/lessons/100').set('Cookie', cookie).expect(403);
        await server().post('/api/student/lessons/100/complete').set('Cookie', cookie).send({ enrollmentId: 1 }).expect(403);
      }
    });

    it('tổng quan chỉ trả ghi danh của chính học viên', async () => {
      const res = await server().get('/api/student/overview').set('Cookie', await as('STUDENT')).expect(200);
      expect(res.body.map((r: any) => r.id)).toEqual([1]);
      expect(res.body[0].theory).toEqual({ done: 0, total: 3 });
    });

    it('bấm "Đã học xong" với ghi danh của người khác bị 403, không ghi tiến độ', async () => {
      const student = await as('STUDENT');
      await server().post('/api/student/lessons/100/complete').set('Cookie', student).send({ enrollmentId: 2 }).expect(403);
      await server().get('/api/student/lessons/100?enrollmentId=2').set('Cookie', student).expect(403);
      expect(upsert).not.toHaveBeenCalled();
    });

    it('bấm "Đã học xong" với ghi danh của mình thì ghi tiến độ; bài không có thì 404', async () => {
      const student = await as('STUDENT');
      await server().post('/api/student/lessons/100/complete').set('Cookie', student).send({ enrollmentId: 1 }).expect(200);
      expect(upsert).toHaveBeenCalledTimes(1);
      await server().post('/api/student/lessons/999/complete').set('Cookie', student).send({ enrollmentId: 1 }).expect(404);
    });
  });

  describe('/api/teacher/requests', () => {
    const body = { enrollmentId: 1, type: 'DATA_CORRECTION', content: 'TEST: xin điều chỉnh số liệu DAT' };

    it('chỉ giáo viên gửi và xem được', async () => {
      for (const role of ['ADMIN', 'CONSULTANT', 'ACCOUNTANT', 'STUDENT'] as const) {
        const cookie = await as(role);
        await server().post('/api/teacher/requests').set('Cookie', cookie).send(body).expect(403);
        await server().get('/api/teacher/requests').set('Cookie', cookie).expect(403);
      }
      expect(requests).toHaveLength(0);
    });

    it('giáo viên chỉ gửi cho học viên mình phụ trách; nội dung quá ngắn bị từ chối', async () => {
      const teacher = await as('TEACHER');
      await server().post('/api/teacher/requests').set('Cookie', teacher).send(body).expect(201);
      expect(requests).toHaveLength(1);
      expect(requests[0].requestedById).toBe(4);
      await server().post('/api/teacher/requests').set('Cookie', teacher).send({ ...body, enrollmentId: 2 }).expect(403);
      await server().post('/api/teacher/requests').set('Cookie', teacher).send({ ...body, content: 'ngắn' }).expect(400);
      expect(requests).toHaveLength(1);
    });

    it('giáo viên chỉ xem yêu cầu của mình', async () => {
      requests.push({ id: 1, requestedById: 4 }, { id: 2, requestedById: 7 });
      const res = await server().get('/api/teacher/requests').set('Cookie', await as('TEACHER')).expect(200);
      expect(res.body.map((r: any) => r.id)).toEqual([1]);
    });

    it('chỉ Admin duyệt; duyệt lần hai bị 409', async () => {
      requests.push({ id: 1, status: 'PENDING', requestedById: 4 });
      const review = (cookie: string) => server().post('/api/admin/teacher-requests/1/review').set('Cookie', cookie).send({ approve: true });
      await review(await as('TEACHER')).expect(403);
      await server().get('/api/admin/teacher-requests').set('Cookie', await as('TEACHER')).expect(403);
      const admin = await as('ADMIN');
      await review(admin).expect(204);
      expect(requests[0].status).toBe('APPROVED');
      await review(admin).expect(409);
    });
  });
});
