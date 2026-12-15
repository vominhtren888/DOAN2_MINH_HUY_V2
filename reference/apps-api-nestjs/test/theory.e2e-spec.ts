import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import bcrypt from 'bcrypt';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { KichHoatService } from '../src/xac-thuc/kich-hoat.js';
import { DA_KICH_HOAT } from './kich-hoat-gia.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { damBaoTrong } from '../src/thuc-hanh-lai-xe/thuc-hanh-lai-xe.controller.js';

// Dữ liệu TEST trong bộ nhớ, không đụng database thật
const PASSWORD = 'mat-khau-TEST-123';
// id 1..5 theo vai trò; 6 = học viên khác, 7 = giáo viên khác, 8 = học viên bảo lưu
const people = [
  ['admin', 'ADMIN'], ['consultant', 'CONSULTANT'], ['accountant', 'ACCOUNTANT'], ['teacher', 'TEACHER'],
  ['student', 'STUDENT'], ['student2', 'STUDENT'], ['teacher2', 'TEACHER'], ['paused', 'STUDENT'],
] as const;
type Person = (typeof people)[number][0];
const teacherUser: Record<number, number> = { 40: 4, 41: 7 };
const enrollments = [
  { id: 1, classId: 1, userId: 5, status: 'STUDYING' },
  { id: 2, classId: 2, userId: 6, status: 'STUDYING' },
  { id: 3, classId: 1, userId: 8, status: 'SUSPENDED' },
];
const at = (h: number) => new Date(`2026-12-20T${String(h).padStart(2, '0')}:00:00Z`);

// Bộ lọc Prisma thu gọn, đủ cho các where của lịch lý thuyết và thực hành
const match = (row: any, where: any): boolean =>
  Object.entries<any>(where).every(([key, value]) => {
    if (value === undefined) return true;
    if (key === 'OR') return value.some((w: any) => match(row, w));
    if (key === 'teacher') return teacherUser[row.teacherId] === value.userId;
    if (key === 'enrollment') return enrollments.find((e) => e.id === row.enrollmentId)!.classId === value.classId;
    if (key === 'class') {
      const some = value.enrollments.some;
      return enrollments.some(
        (e) =>
          e.classId === row.classId &&
          (some.id === undefined || e.id === some.id) &&
          (!some.student || e.userId === some.student.userId) &&
          (!some.status || !some.status.notIn.includes(e.status)),
      );
    }
    if (value && typeof value === 'object') {
      if ('lt' in value) return row[key] < value.lt;
      if ('gt' in value) return row[key] > value.gt;
      if ('not' in value) return row[key] !== value.not;
      if ('equals' in value) return row[key]?.toLowerCase() === value.equals.toLowerCase();
    }
    return row[key] === value;
  });

describe('Lịch lý thuyết (e2e)', () => {
  let app: INestApplication<App>;
  let users: any[];
  let theory: any[];
  let practice: any[];
  const table = (rows: () => any[]) => ({
    findMany: async ({ where }: any) => rows().filter((r) => match(r, where)),
    findFirst: async ({ where }: any) => rows().find((r) => match(r, where)) ?? null,
    findUnique: async ({ where }: any) => rows().find((r) => r.id === where.id) ?? null,
    create: async ({ data }: any) => {
      const row = { id: rows().length + 1, status: 'SCHEDULED', ...data };
      rows().push(row);
      return row;
    },
    update: async ({ where, data }: any) => Object.assign(rows().find((r) => r.id === where.id), data),
  });
  const byWhere = (where: any) => users.find((u) => u.id === where.id || u.email === where.email) ?? null;
  const prisma: any = {
    $transaction: (fn: (tx: unknown) => unknown) => fn(prisma),
    auditLog: { create: async () => ({}) },
    user: {
      findUnique: async ({ where }: any) => byWhere(where),
      findUniqueOrThrow: async ({ where }: any) => byWhere(where),
    },
    trainingClass: { findUnique: async ({ where }: any) => ([1, 2, 3].includes(where.id) ? { id: where.id } : null) },
    teacherProfile: { findFirst: async ({ where }: any) => (teacherUser[where.id] ? { id: where.id } : null) },
    teacherAvailability: { findMany: async () => [] },
    theorySchedule: table(() => theory),
    practiceSchedule: table(() => practice),
  };

  // #1 lớp 1, GV 40, phòng P1, 8h-10h. #2 lớp 2, GV 41, online, 13h-15h. Thực hành: ghi danh 2, GV 41, 17h-18h.
  beforeEach(async () => {
    const passwordHash = await bcrypt.hash(PASSWORD, 4);
    users = people.map(([name, role], i) => ({
      id: i + 1, email: `${name}@minhhuy.test`, name: `TEST ${name}`, role, isActive: true, passwordHash,
    }));
    theory = [
      { id: 1, classId: 1, teacherId: 40, startsAt: at(8), endsAt: at(10), room: 'P1', meetingUrl: null, status: 'SCHEDULED' },
      { id: 2, classId: 2, teacherId: 41, startsAt: at(13), endsAt: at(15), room: null, meetingUrl: 'https://meet.test/a', status: 'SCHEDULED' },
    ];
    practice = [{ id: 1, enrollmentId: 2, teacherId: 41, startsAt: at(17), endsAt: at(18), status: 'SCHEDULED' }];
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
  const as = async (who: Person) => {
    const res = await server().post('/api/auth/login').send({ email: `${who}@minhhuy.test`, password: PASSWORD }).expect(200);
    return res.headers['set-cookie'] as unknown as string[];
  };
  const list = async (who: Person, path: string) =>
    (await server().get(`/api/${path}`).set('Cookie', await as(who)).expect(200)).body.map((r: any) => r.id);
  const body = (over: object = {}) => ({
    classId: 3, teacherId: 40, startsAt: at(11), endsAt: at(12), room: 'P2', ...over,
  });

  it('mỗi người chỉ thấy buổi của mình', async () => {
    expect(await list('student', 'student/theory-schedules')).toEqual([1]);
    expect(await list('student2', 'student/theory-schedules')).toEqual([2]);
    expect(await list('paused', 'student/theory-schedules')).toEqual([]);
    expect(await list('teacher', 'teacher/theory-schedules')).toEqual([1]);
    expect(await list('teacher2', 'teacher/theory-schedules')).toEqual([2]);
    expect(await list('admin', 'admin/theory-schedules')).toEqual([1, 2]);
    expect(await list('admin', 'admin/theory-schedules?classId=2')).toEqual([2]);
  });

  it('chặn sai vai trò và chưa đăng nhập', async () => {
    await server().get('/api/student/theory-schedules').expect(401);
    for (const who of ['consultant', 'accountant', 'teacher', 'student'] as const) {
      const cookie = await as(who);
      await server().get('/api/admin/theory-schedules').set('Cookie', cookie).expect(403);
      await server().post('/api/admin/theory-schedules').set('Cookie', cookie).send(body()).expect(403);
      await server().patch('/api/admin/theory-schedules/1').set('Cookie', cookie).send({ status: 'CANCELLED' }).expect(403);
    }
  });

  it('kiểm tra dữ liệu và chống trùng giờ', async () => {
    const cookie = await as('admin');
    const post = (over: object, status: number) =>
      server().post('/api/admin/theory-schedules').set('Cookie', cookie).send(body(over)).expect(status);
    await post({ teacherId: undefined }, 400);
    await post({ startsAt: undefined }, 400);
    await post({ endsAt: at(11) }, 400);
    await post({ room: '  ' }, 400);
    await post({ meetingUrl: 'javascript:alert(1)' }, 400);
    await post({ meetingUrl: 'http://meet.test/a' }, 400);
    await post({ classId: 9 }, 400);
    await post({ teacherId: 99 }, 400);
    await post({ startsAt: at(9) }, 409); // giáo viên 40
    await post({ classId: 1, teacherId: 41, startsAt: at(9) }, 409); // lớp 1
    await post({ teacherId: 41, room: 'p1', startsAt: at(9) }, 409); // phòng P1
    await post({ teacherId: 41, startsAt: at(17), endsAt: at(18) }, 409); // GV đang dạy thực hành
    await post({ classId: 2, startsAt: at(17), endsAt: at(18) }, 409); // học viên lớp 2 đang tập lái
    await post({}, 201);
  });

  it('sửa không tự trùng chính nó; hủy rồi thì không sửa nữa', async () => {
    const cookie = await as('admin');
    const patch = (data: object, status: number, id = 1) =>
      server().patch(`/api/admin/theory-schedules/${id}`).set('Cookie', cookie).send(data).expect(status);
    await patch({ endsAt: at(11) }, 200);
    await patch({ room: null }, 400); // bỏ phòng mà không có link
    await patch({ room: null, meetingUrl: 'https://meet.test/b' }, 200);
    await patch({ status: 'CANCELLED' }, 200);
    await patch({ content: 'x' }, 409);
    await patch({ content: 'x' }, 404, 99);
  });

  it('lịch thực hành không đè lên buổi lý thuyết', async () => {
    const slot = { vehicleId: null, startsAt: at(9), endsAt: at(10) };
    await expect(damBaoTrong(prisma, { ...slot, enrollmentId: 2, teacherId: 40 })).rejects.toThrow('Giáo viên');
    await expect(damBaoTrong(prisma, { ...slot, enrollmentId: 1, teacherId: 41 })).rejects.toThrow('Lớp của học viên');
    await expect(damBaoTrong(prisma, { ...slot, enrollmentId: 2, teacherId: 41 })).resolves.toBeUndefined();
  });
});
