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
const KHOA_VAI_TRO = ['ADMIN', 'CONSULTANT', 'ACCOUNTANT', 'TEACHER', 'STUDENT'] as const;
type Role = (typeof KHOA_VAI_TRO)[number];

// User id: ADMIN 1 ... TEACHER 4, STUDENT 5. User 6 (học viên khác), 7 (giáo viên khác) không đăng nhập.
// Giáo viên hồ sơ 40 = user 4, hồ sơ 41 = user 7.
const teacherUser: Record<number, number> = { 40: 4, 41: 7 };
// Ghi danh 1: học viên 5 do GV 40 phụ trách. Ghi danh 2: học viên 6 do GV 41. Ghi danh 3: học viên 6 do GV 40.
const enrollments = [
  { id: 1, studentUserId: 5, teacherId: 40 },
  { id: 2, studentUserId: 6, teacherId: 41 },
  { id: 3, studentUserId: 6, teacherId: 40 },
];
const course = { licenseClassCode: 'B', transmission: 'AUTO' };
const vehicles = [
  { id: 1, plate: '51A-111.11', isActive: true, ...course },
  { id: 2, plate: '51A-222.22', isActive: true, ...course },
  { id: 3, plate: '51A-333.33', isActive: false, ...course },
];

const at = (h: number) => new Date(`2026-12-20T${String(h).padStart(2, '0')}:00:00Z`);

const matchEnrollment = (e: (typeof enrollments)[number], where: any): boolean =>
  Object.entries<any>(where).every(([key, value]) => {
    if (key === 'student') return e.studentUserId === value.userId;
    if (key === 'assignments')
      return value.some.endedAt === null && teacherUser[e.teacherId] === value.some.teacher.userId;
    return false;
  });

const matchSchedule = (s: any, where: any): boolean =>
  Object.entries<any>(where).every(([key, value]) => {
    if (value === undefined) return true;
    if (key === 'AND') return value.every((w: any) => matchSchedule(s, w));
    if (key === 'OR') return value.some((w: any) => matchSchedule(s, w));
    if (key === 'startsAt') return s.startsAt < value.lt;
    if (key === 'endsAt') return s.endsAt > value.gt;
    if (key === 'teacher') return teacherUser[s.teacherId] === value.userId;
    if (key === 'enrollment')
      return matchEnrollment(enrollments.find((e) => e.id === s.enrollmentId)!, value);
    if (value && typeof value === 'object' && 'not' in value) return s[key] !== value.not;
    return s[key] === value;
  });

describe('Xe và lịch thực hành (e2e)', () => {
  let app: INestApplication<App>;
  let users: any[];
  let schedules: any[];
  let sessions: any[];
  const auditLog = jest.fn<(args: any) => Promise<unknown>>();
  const byWhere = (where: any) =>
    users.find((u) => u.id === where.id || u.email === where.email) ?? null;

  const prisma: any = {
    $transaction: (fn: (tx: unknown) => unknown) => fn(prisma),
    auditLog: { create: auditLog },
    user: {
      findUnique: async ({ where }: any) => byWhere(where),
      findUniqueOrThrow: async ({ where }: any) => byWhere(where),
    },
    enrollment: {
      findUnique: async ({ where }: any) => {
        const e = enrollments.find((r) => r.id === where.id);
        return e ? { status: 'STUDYING', registration: { course } } : null;
      },
    },
    teacherAssignment: {
      findFirst: async ({ where }: any) => {
        const e = enrollments.find((r) => r.id === where.enrollmentId);
        return e ? { teacherId: e.teacherId } : null;
      },
    },
    theorySchedule: { findFirst: async () => null }, // chiều trùng với lý thuyết test ở theory.e2e-spec
    teacherAvailability: { findMany: async () => [] }, // lịch bận giáo viên: test này không có dòng nào
    vehicle: {
      findMany: async () => vehicles,
      findUnique: async ({ where }: any) => vehicles.find((v) => v.id === where.id) ?? null,
    },
    practiceSchedule: {
      findMany: async ({ where }: any) => schedules.filter((s) => matchSchedule(s, where ?? {})),
      findFirst: async ({ where }: any) => schedules.find((s) => matchSchedule(s, where)) ?? null,
      findUnique: async ({ where }: any) => {
        const s = schedules.find((x) => x.id === where.id);
        return s
          ? { ...s, session: sessions.find((x) => x.scheduleId === s.id) ?? null, enrollment: { registration: { course } } }
          : null;
      },
      create: async ({ data }: any) => {
        const row = { id: schedules.length + 1, status: 'SCHEDULED', ...data };
        schedules.push(row);
        return row;
      },
      update: async ({ where, data }: any) => Object.assign(schedules.find((s) => s.id === where.id), data),
      updateMany: async ({ where, data }: any) => {
        const s = schedules.find((x) => matchSchedule(x, where));
        if (s) Object.assign(s, data);
        return { count: s ? 1 : 0 };
      },
    },
    practiceSession: {
      create: async ({ data }: any) => {
        const row = { id: sessions.length + 1, ...data };
        sessions.push(row);
        return row;
      },
    },
  };

  // Lịch có sẵn: #1 GV 40, xe 1, ghi danh 1, 8h-10h. #2 GV 41, ghi danh 2, 13h-15h.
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
    schedules = [
      { id: 1, enrollmentId: 1, teacherId: 40, vehicleId: 1, startsAt: at(8), endsAt: at(10), status: 'SCHEDULED' },
      { id: 2, enrollmentId: 2, teacherId: 41, vehicleId: null, startsAt: at(13), endsAt: at(15), status: 'SCHEDULED' },
    ];
    sessions = [];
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
  const as = async (role: Role) => {
    const res = await server()
      .post('/api/auth/login')
      .send({ email: `${role.toLowerCase()}@minhhuy.test`, password: PASSWORD })
      .expect(200);
    return res.headers['set-cookie'][0].split(';')[0];
  };
  const create = (cookie: string, body: object) =>
    server().post('/api/admin/practice/schedules').set('Cookie', cookie).send(body);

  describe('xe', () => {
    it('giáo viên chỉ đọc; vai trò khác không xem được', async () => {
      const teacher = await as('TEACHER');
      await server().get('/api/vehicles').set('Cookie', teacher).expect(200);
      await server().post('/api/vehicles').set('Cookie', teacher).send({ plate: '51A-999.99', licenseClassCode: 'B', transmission: 'AUTO' }).expect(403);
      await server().get('/api/vehicles').set('Cookie', await as('STUDENT')).expect(403);
    });
  });

  describe('chặn trùng lịch', () => {
    it('trùng giờ cùng giáo viên: 409', async () => {
      // ghi danh 3 cũng do GV 40 phụ trách, giờ 9h-11h chồng lên lịch #1
      const res = await create(await as('ADMIN'), { enrollmentId: 3, startsAt: at(9), endsAt: at(11) }).expect(409);
      expect(res.body.message).toMatch(/Giáo viên/);
    });

    it('trùng giờ cùng xe (giáo viên khác): 409', async () => {
      const res = await create(await as('ADMIN'), { enrollmentId: 2, vehicleId: 1, startsAt: at(9), endsAt: at(11) }).expect(409);
      expect(res.body.message).toMatch(/Xe/);
    });

    it('nối tiếp đúng giờ kết thúc thì được; lịch đã hủy không chặn', async () => {
      const admin = await as('ADMIN');
      await create(admin, { enrollmentId: 3, vehicleId: 1, startsAt: at(10), endsAt: at(12) }).expect(201);
      schedules[0].status = 'CANCELLED';
      await create(admin, { enrollmentId: 3, vehicleId: 2, startsAt: at(7), endsAt: at(9) }).expect(201);
      // không đếm dòng LOGIN do lần đăng nhập ở đầu test
      const actions = auditLog.mock.calls.map(([a]) => a.data.action).filter((a: string) => a !== 'LOGIN');
      expect(actions).toHaveLength(2);
    });

    it('giờ kết thúc trước giờ bắt đầu: 400; xe ngừng dùng: 400', async () => {
      const admin = await as('ADMIN');
      await create(admin, { enrollmentId: 3, startsAt: at(12), endsAt: at(11) }).expect(400);
      await create(admin, { enrollmentId: 3, vehicleId: 3, startsAt: at(16), endsAt: at(17) }).expect(400);
    });

    it('sửa lịch dời vào giờ trùng: 409; dời sang giờ trống thì về chờ xác nhận', async () => {
      const admin = await as('ADMIN');
      schedules[1].status = 'CONFIRMED';
      await server().patch('/api/admin/practice/schedules/2').set('Cookie', admin).send({ vehicleId: 1, startsAt: at(9), endsAt: at(11) }).expect(409);
      await server().patch('/api/admin/practice/schedules/2').set('Cookie', admin).send({ startsAt: at(16), endsAt: at(18) }).expect(200);
      expect(schedules[1]).toMatchObject({ status: 'SCHEDULED', confirmedAt: null });
    });

    it('chỉ Admin tạo, sửa lịch', async () => {
      const teacher = await as('TEACHER');
      await create(teacher, { enrollmentId: 1, startsAt: at(16), endsAt: at(17) }).expect(403);
      await server().patch('/api/admin/practice/schedules/1').set('Cookie', teacher).send({ status: 'CANCELLED' }).expect(403);
    });
  });

  describe('truy cập chéo ID', () => {
    it('giáo viên chỉ thấy lịch học viên mình phụ trách', async () => {
      const res = await server().get('/api/teacher/practice/schedules').set('Cookie', await as('TEACHER')).expect(200);
      expect(res.body.map((s: any) => s.id)).toEqual([1]);
    });

    it('giáo viên xác nhận, ghi nhận lịch của giáo viên khác hoặc ID không có: 403', async () => {
      const teacher = await as('TEACHER');
      await server().post('/api/teacher/practice/schedules/2/confirm').set('Cookie', teacher).expect(403);
      await server().post('/api/teacher/practice/schedules/999/confirm').set('Cookie', teacher).expect(403);
      await server().post('/api/teacher/practice/schedules/2/session').set('Cookie', teacher).send({ attendance: 'ABSENT' }).expect(403);
      expect(schedules[1].status).toBe('SCHEDULED');
      expect(sessions).toHaveLength(0);
    });

    it('xác nhận rồi ghi nhận lịch của mình: nguồn MANUAL, người ghi là giáo viên', async () => {
      const teacher = await as('TEACHER');
      await server().post('/api/teacher/practice/schedules/1/session').set('Cookie', teacher).send({ attendance: 'ABSENT' }).expect(409);
      await server().post('/api/teacher/practice/schedules/1/confirm').set('Cookie', teacher).expect(201);
      await server().post('/api/teacher/practice/schedules/1/session').set('Cookie', teacher).send({ attendance: 'PRESENT' }).expect(400);
      const res = await server()
        .post('/api/teacher/practice/schedules/1/session')
        .set('Cookie', teacher)
        .send({
          attendance: 'PRESENT',
          startedAt: at(8),
          endedAt: at(10),
          content: 'TEST ghép xe',
          evaluations: [{ skill: 'TEST ghép xe dọc', result: 'NEEDS_PRACTICE' }],
        })
        .expect(201);
      expect(res.body.source).toBe('MANUAL');
      expect(sessions[0]).toMatchObject({ scheduleId: 1, recordedById: 4 });
      expect(auditLog).toHaveBeenLastCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ action: 'RECORD_PRACTICE_SESSION', after: expect.objectContaining({ source: 'MANUAL', minutes: 120 }) }),
        }),
      );
    });

    it('học viên chỉ thấy lịch của mình, không vào được API giáo viên, Admin', async () => {
      const student = await as('STUDENT');
      const res = await server().get('/api/student/practice').set('Cookie', student).expect(200);
      expect(res.body.map((s: any) => s.id)).toEqual([1]);
      await server().get('/api/teacher/practice/schedules').set('Cookie', student).expect(403);
      await server().post('/api/teacher/practice/schedules/1/confirm').set('Cookie', student).expect(403);
      await server().get('/api/admin/practice/schedules').set('Cookie', student).expect(403);
    });
  });
});
