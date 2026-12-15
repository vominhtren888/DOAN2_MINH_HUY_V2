import { jest } from '@jest/globals';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import bcrypt from 'bcrypt';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { KichHoatService } from '../src/xac-thuc/kich-hoat.js';
import { DA_KICH_HOAT } from './kich-hoat-gia.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

// Dữ liệu TEST trong bộ nhớ, không đụng database thật. Không phải dữ liệu DAT thật.
const PASSWORD = 'mat-khau-TEST-123';
const KHOA_VAI_TRO = ['ADMIN', 'CONSULTANT', 'ACCOUNTANT', 'TEACHER', 'STUDENT'] as const;
type Role = (typeof KHOA_VAI_TRO)[number];

// User 5 = STUDENT đăng nhập; user 6 = học viên khác. GV hồ sơ 40 = user 4 (TEACHER), 41 = user 7.
const teacherUser: Record<number, number> = { 40: 4, 41: 7 };
const enrollments = [
  { id: 1, studentUserId: 5, email: 'student@minhhuy.test', name: 'TEST Học viên 5', teacherId: 40 },
  { id: 2, studentUserId: 6, email: 'hv6@minhhuy.test', name: 'TEST Học viên 6', teacherId: 41 },
];
const course = { licenseClassCode: 'B', transmission: 'AUTO' };
const requirements = [{ licenseClassCode: 'B', transmission: 'AUTO', minKm: 710, minHours: 12, requiresNight: true }];

const matchEnrollment = (e: (typeof enrollments)[number], where: any): boolean =>
  Object.entries<any>(where).every(([key, value]) => {
    if (key === 'AND') return value.every((w: any) => matchEnrollment(e, w));
    if (key === 'OR') return true; // truy vấn đối chiếu: trả hết, code tự lọc
    if (key === 'id') return e.id === value;
    if (key === 'student') return e.studentUserId === value.userId;
    if (key === 'assignments')
      return value.some.endedAt === null && teacherUser[e.teacherId] === value.some.teacher.userId;
    return false;
  });

const CSV = [
  'ma_ban_ghi,ma_ghi_danh,email_hoc_vien,bat_dau,ket_thuc,quang_duong_km,ban_dem_phut',
  'R-1,1,,2026-12-20 08:00,2026-12-20 10:00,40,0',
  ',,hv6@minhhuy.test,21/12/2026 18:00,21/12/2026 20:00,35.5,60',
].join('\n');

describe('DAT (e2e)', () => {
  let app: INestApplication<App>;
  let users: any[];
  let jobs: any[];
  let raws: any[];
  let sessions: any[];
  let adjustments: any[];
  const auditLog = jest.fn<(args: any) => Promise<unknown>>();
  const byWhere = (where: any) => users.find((u) => u.id === where.id || u.email === where.email) ?? null;
  const shape = (e: (typeof enrollments)[number]) => ({
    id: e.id,
    status: 'STUDYING',
    student: { user: { name: e.name, email: e.email } },
    registration: { course },
    datSessions: sessions.filter((s) => s.enrollmentId === e.id).map((s) => ({ ...s, vehicle: null })),
  });

  const prisma: any = {
    $transaction: (fn: (tx: unknown) => unknown) => fn(prisma),
    auditLog: { create: auditLog },
    user: {
      findUnique: async ({ where }: any) => byWhere(where),
      findUniqueOrThrow: async ({ where }: any) => byWhere(where),
    },
    enrollment: {
      findMany: async ({ where }: any) => enrollments.filter((e) => matchEnrollment(e, where)).map(shape),
      findFirst: async ({ where }: any) => enrollments.filter((e) => matchEnrollment(e, where)).map(shape)[0] ?? null,
      findUnique: async ({ where }: any) => (enrollments.some((e) => e.id === where.id) ? { id: where.id } : null),
    },
    vehicle: { findMany: async () => [] },
    datDevice: { findMany: async () => [] },
    datRequirement: { findMany: async () => requirements },
    datProvider: { findUnique: async ({ where }: any) => (where.id === 1 ? { id: 1, isActive: true } : null) },
    datImportJob: {
      create: async ({ data }: any) => {
        const row = { id: jobs.length + 1, ...data };
        jobs.push(row);
        return row;
      },
      update: async ({ where, data }: any) => Object.assign(jobs.find((j) => j.id === where.id), data),
    },
    // Không có update/delete: code gọi sửa dữ liệu gốc thì test hỏng ngay
    datRawRecord: {
      findMany: async ({ where }: any) => raws.filter((r) => where.dedupKey.in.includes(r.dedupKey)),
      create: async ({ data }: any) => {
        if (raws.some((r) => r.dedupKey === data.dedupKey)) throw new Prisma.PrismaClientKnownRequestError('unique', { code: 'P2002', clientVersion: 'test' });
        const row = { id: raws.length + 1, ...data };
        raws.push(row);
        return row;
      },
      createManyAndReturn: async ({ data, skipDuplicates }: any) => {
        expect(skipDuplicates).toBe(true);
        const fresh = data.filter((d: any) => !raws.some((r) => r.dedupKey === d.dedupKey));
        const rows = fresh.map((d: any, i: number) => ({ id: raws.length + i + 1, ...d }));
        raws.push(...rows);
        return rows;
      },
    },
    datSession: {
      createMany: async ({ data }: any) => {
        for (const d of data) sessions.push({ id: sessions.length + 1, verification: 'UNVERIFIED', updatedAt: new Date(0), ...d });
        return { count: data.length };
      },
      create: async ({ data }: any) => {
        const row = { id: sessions.length + 1, verification: 'UNVERIFIED', updatedAt: new Date(0), ...data };
        sessions.push(row);
        return row;
      },
      findUnique: async ({ where }: any) => sessions.find((s) => s.id === where.id) ?? null,
      updateMany: async ({ where, data }: any) => {
        const s = sessions.find((x) => x.id === where.id && x.updatedAt.getTime() === where.updatedAt.getTime());
        if (s) Object.assign(s, data, { updatedAt: new Date() });
        return { count: s ? 1 : 0 };
      },
    },
    datAdjustmentLog: {
      create: async ({ data }: any) => {
        adjustments.push(data);
        return data;
      },
    },
  };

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
    jobs = [];
    raws = [];
    sessions = [];
    adjustments = [];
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
  const upload = (cookie: string, step: 'preview' | 'commit', csv = CSV) =>
    server()
      .post(`/api/admin/dat/imports/${step}`)
      .set('Cookie', cookie)
      .field('providerId', '1')
      .attach('file', Buffer.from(csv, 'utf8'), 'dat-test.csv');

  describe('nhập file chống trùng (idempotent)', () => {
    it('xem trước không ghi; nhập lại cùng file không tạo bản ghi mới', async () => {
      const admin = await as('ADMIN');
      const preview = await upload(admin, 'preview').expect(200);
      expect(preview.body).toMatchObject({ totalRows: 2, readyRows: 2, duplicateRows: 0, errors: [] });
      expect(preview.body.rows.map((r: any) => r.enrollmentId)).toEqual([1, 2]);
      expect(raws).toHaveLength(0);

      const first = await upload(admin, 'commit').expect(201);
      expect(first.body).toMatchObject({ status: 'COMPLETED', importedRows: 2, duplicateRows: 0 });
      expect(sessions.map((s) => s.source)).toEqual(['FILE', 'FILE']);

      const again = await upload(admin, 'commit').expect(201);
      expect(again.body).toMatchObject({ status: 'COMPLETED', importedRows: 0, duplicateRows: 2 });
      expect(raws).toHaveLength(2);
      expect(sessions).toHaveLength(2);

      const recheck = await upload(admin, 'preview').expect(200);
      expect(recheck.body.rows.map((r: any) => r.duplicate)).toEqual(['DATABASE', 'DATABASE']);
    });

    it('dòng lặp trong cùng file chỉ nhập một lần; dòng lỗi báo đúng số dòng', async () => {
      const lines = CSV.split('\n');
      const csv = [...lines, lines[2], ',1,,32/12/2026 08:00,2026-12-22 09:00,10,'].join('\n');
      const res = await upload(await as('ADMIN'), 'commit', csv).expect(201);
      expect(res.body).toMatchObject({ status: 'PARTIAL', importedRows: 2, duplicateRows: 1, errorRows: 1 });
      expect(res.body.errors).toEqual([{ line: 5, message: expect.stringMatching(/Thời gian/) }]);
    });

    it('thiếu cột bắt buộc: 400, không ghi gì', async () => {
      await upload(await as('ADMIN'), 'commit', 'ma_ghi_danh,bat_dau\n1,2026-12-20 08:00').expect(400);
      expect(jobs).toHaveLength(0);
    });
  });

  describe('hiệu chỉnh không ghi đè dữ liệu gốc', () => {
    it('sửa phiên ghi log điều chỉnh + ghiNhatKy, dat_raw_records giữ nguyên', async () => {
      const admin = await as('ADMIN');
      await upload(admin, 'commit').expect(201);
      const rawBefore = structuredClone(raws);

      await server().patch('/api/admin/dat/sessions/1').set('Cookie', admin).send({ distanceKm: 38 }).expect(400); // thiếu lý do
      await server()
        .patch('/api/admin/dat/sessions/1')
        .set('Cookie', admin)
        .send({ distanceKm: 38, verification: 'VERIFIED', reason: 'TEST đối chiếu sổ' })
        .expect(200);

      expect(raws).toEqual(rawBefore);
      expect(sessions[0]).toMatchObject({ distanceMeters: 38_000, verification: 'VERIFIED', verifiedById: 1 });
      expect(adjustments).toEqual([
        expect.objectContaining({
          sessionId: 1,
          createdById: 1,
          before: { distanceMeters: 40_000, verification: 'UNVERIFIED' },
          after: { distanceMeters: 38_000, verification: 'VERIFIED' },
        }),
      ]);
      expect(auditLog).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ action: 'ADJUST_DAT_SESSION', entityId: '1' }) }),
      );
    });

    it('giáo viên, học viên không sửa được dữ liệu DAT', async () => {
      await upload(await as('ADMIN'), 'commit').expect(201);
      for (const role of ['TEACHER', 'STUDENT'] as const)
        await server()
          .patch('/api/admin/dat/sessions/1')
          .set('Cookie', await as(role))
          .send({ distanceKm: 99, reason: 'TEST thử sửa' })
          .expect(403);
      expect(sessions[0].distanceMeters).toBe(40_000);
    });
  });

  describe('nhập tay', () => {
    it('ghi nguồn MANUAL, người tạo, chưa xác minh; không tính vào tiến độ chính thức', async () => {
      const admin = await as('ADMIN');
      const body = { enrollmentId: 1, startedAt: '2026-12-22T08:00', endedAt: '2026-12-22T09:00', distanceKm: 20, origin: 'TEST sổ theo dõi' };
      await server().post('/api/admin/dat/sessions/manual').set('Cookie', admin).send(body).expect(201);
      await server().post('/api/admin/dat/sessions/manual').set('Cookie', admin).send(body).expect(409);
      expect(jobs[0]).toMatchObject({ source: 'MANUAL', createdById: 1 });
      expect(sessions[0]).toMatchObject({ source: 'MANUAL', verification: 'UNVERIFIED' });

      const res = await server().get('/api/dat/progress/1').set('Cookie', await as('STUDENT')).expect(200);
      expect(res.body.dat.counted.km).toBe(0);
      expect(res.body.dat.totals.manualUnverified).toMatchObject({ sessions: 1, distanceMeters: 20_000 });
      expect(res.body.datSessions[0].source).toBe('MANUAL');
    });
  });

  describe('chặn IDOR', () => {
    beforeEach(async () => {
      await upload(await as('ADMIN'), 'commit').expect(201);
    });

    it('học viên chỉ thấy tiến độ của mình', async () => {
      const student = await as('STUDENT');
      const list = await server().get('/api/dat/progress').set('Cookie', student).expect(200);
      expect(list.body.map((r: any) => r.id)).toEqual([1]);
      await server().get('/api/dat/progress/2').set('Cookie', student).expect(403);
      await server().get('/api/dat/progress/999').set('Cookie', student).expect(403);
    });

    it('giáo viên chỉ thấy học viên đang được phân công', async () => {
      const teacher = await as('TEACHER');
      const list = await server().get('/api/dat/progress').set('Cookie', teacher).expect(200);
      expect(list.body.map((r: any) => r.id)).toEqual([1]);
      await server().get('/api/dat/progress/1').set('Cookie', teacher).expect(200);
      await server().get('/api/dat/progress/2').set('Cookie', teacher).expect(403);
    });

    it('Admin xem toàn trung tâm; vai trò khác không vào được API quản trị DAT', async () => {
      const list = await server().get('/api/dat/progress').set('Cookie', await as('ADMIN')).expect(200);
      expect(list.body.map((r: any) => r.id).sort()).toEqual([1, 2]);
      for (const role of ['CONSULTANT', 'ACCOUNTANT', 'TEACHER', 'STUDENT'] as const) {
        const cookie = await as(role);
        await server().get('/api/admin/dat/providers').set('Cookie', cookie).expect(403);
        await upload(cookie, 'commit').expect(403);
      }
      await server().get('/api/dat/progress').set('Cookie', await as('CONSULTANT')).expect(403);
    });
  });
});
