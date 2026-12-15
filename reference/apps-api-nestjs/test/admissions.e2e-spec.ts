import { jest } from '@jest/globals';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import bcrypt from 'bcrypt';
import { randomBytes } from 'node:crypto';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { giaiMaCccd } from '../src/tuyen-sinh/cccd.js';
import { trangThaiTiepTheo, duTuoi } from '../src/tuyen-sinh/quy-tac.js';
import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

// Dữ liệu TEST trong bộ nhớ, không đụng database thật
const PASSWORD = 'mat-khau-TEST-123';
const NATIONAL_ID = '001200012345';
const KHOA_VAI_TRO = [
  'ADMIN',
  'CONSULTANT',
  'ACCOUNTANT',
  'TEACHER',
  'STUDENT',
] as const;

const form = {
  fullName: 'Nguyễn Văn Thử',
  birthDate: '2000-05-20',
  phone: '0900000000',
  email: 'TEST_dangky@gmail.com',
  nationalId: NATIONAL_ID,
  address: 'Địa chỉ TEST',
  licenseClassCode: 'B',
  transmission: 'AUTO',
  consent: true,
};

describe('Tuyển sinh (e2e)', () => {
  let app: INestApplication<App>;
  let users: any[];
  let rows: any[];
  const logs = jest.fn<(args: any) => Promise<unknown>>();
  const enrolled = jest.fn<(args: any) => Promise<unknown>>();

  const find = (where: any) =>
    rows.find((r) =>
      Object.entries(where).every(([k, v]) => v === undefined || r[k] === v),
    ) ?? null;
  const course = {
    id: 1,
    licenseClassCode: 'B',
    transmission: 'AUTO',
    tuition: 16_500_000,
    licenseClass: { minAge: 18 },
    installments: [{ amount: 8_250_000 }, { amount: 8_250_000 }],
  };
  const withRelations = (row: any) => row && { ...row, course, logs: [] };

  const prisma: any = {
    $transaction: (fn: (tx: unknown) => unknown) => fn(prisma),
    auditLog: { create: async () => ({}) },
    user: {
      findUnique: async ({ where }: any) =>
        users.find((u) => u.id === where.id || u.email === where.email) ?? null,
      findFirst: async ({ where }: any) =>
        users.find((u) => u.email === where.email && u.role === where.role) ??
        null,
      create: async ({ data }: any) => {
        users.push({ id: 50, ...data });
        return { id: 50 };
      },
    },
    course: { findUnique: async () => course },
    registration: {
      create: async ({ data }: any) => {
        if (rows.some((r) => r.nationalIdHash === data.nationalIdHash))
          throw new Prisma.PrismaClientKnownRequestError('trùng', {
            code: 'P2002',
            clientVersion: 'test',
          });
        rows.push({ id: rows.length + 1, status: 'NEW', ...data });
      },
      findFirst: async ({ where }: any) => {
        const row = find(where);
        // Trả đúng các cột select, để test thấy được nếu API xin thêm cột
        return (
          row && {
            code: row.code,
            status: row.status,
            createdAt: new Date(),
            course,
          }
        );
      },
      findUnique: async ({ where }: any) => withRelations(find(where)),
      findMany: async ({ where }: any) =>
        where?.nationalIdHash
          ? rows
              .filter((r) => r.nationalIdHash === where.nationalIdHash && r.id !== where.id.not)
              .map((r) => ({ code: r.code, status: r.status }))
          : [],
      groupBy: async () => [],
      updateMany: async ({ where, data }: any) => {
        const row = find(where);
        if (row) row.status = data.status;
        return { count: row ? 1 : 0 };
      },
      update: async ({ where, data }: any) => Object.assign(find(where), data),
    },
    registrationLog: { create: logs },
    trainingClass: {
      findMany: async () => [],
      deleteMany: async () => ({ count: 0 }),
      findFirst: async ({ where }: any) =>
        where.id === 7 && where.licenseClassCode === 'B' ? { id: 7 } : null,
    },
    studentProfile: {
      findFirst: async ({ where }: any) =>
        users.some((u) => u.email === where.user.email) ? { id: 9 } : null,
    },
    enrollment: { create: enrolled },
    consultation: { create: async () => ({}), findMany: async () => [] },
  };

  beforeAll(() => {
    process.env.NATIONAL_ID_ENC_KEY = randomBytes(32).toString('base64');
    process.env.NATIONAL_ID_HMAC_KEY = randomBytes(32).toString('base64');
    delete process.env.TURNSTILE_SECRET_KEY;
    delete process.env.SMTP_HOST;
  });

  // Mỗi test một app mới để bộ đếm giới hạn không dồn sang nhau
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
    rows = [];
    logs.mockClear();
    enrolled.mockClear();
    const fixture = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue(prisma)
      .compile();
    app = fixture.createNestApplication();
    await app.init();
  });

  afterEach(() => app.close());

  const server = () => request(app.getHttpServer());
  const post = (path: string, body: object) =>
    server().post(`/api/public/${path}`).send(body);
  const as = async (role: (typeof KHOA_VAI_TRO)[number]) => {
    const res = await server()
      .post('/api/auth/login')
      .send({
        email: `${role.toLowerCase()}@minhhuy.test`,
        password: PASSWORD,
      })
      .expect(200);
    return res.headers['set-cookie'][0].split(';')[0];
  };

  it('đăng ký: CCCD được mã hóa, học phí chốt theo đợt, trả mã', async () => {
    const res = await post('registrations', form).expect(201);
    expect(res.body.code).toMatch(/^MH[A-Z2-9]{8}$/);
    expect(res.body.emailQueued).toBe(false);
    const [row] = rows;
    expect(JSON.stringify(row)).not.toContain(NATIONAL_ID);
    expect(giaiMaCccd(row.nationalIdEnc)).toBe(NATIONAL_ID);
    expect(row.email).toBe('test_dangky@gmail.com');
    expect(row.feeSchedule).toEqual([8_250_000, 8_250_000]);
    expect(row.consentAt).toBeInstanceOf(Date);
    await post('registrations', form).expect(409);
  });

  it.each([
    { consent: false },
    { consent: undefined },
    { phone: '123' },
    { nationalId: '123' },
    { licenseClassCode: 'A1' },
    { fullName: 'Mua ngay tại http://spam.test' },
    { birthDate: '2020-01-01' },
    { birthDate: '2001-02-30' },
  ])('đăng ký sai %o trả 400, không ghi gì', async (wrong) => {
    await post('registrations', { ...form, ...wrong }).expect(400);
    expect(rows).toHaveLength(0);
  });

  it('thiếu khóa mã hóa thì từ chối, không lưu CCCD dạng chữ', async () => {
    const saved = process.env.NATIONAL_ID_ENC_KEY;
    process.env.NATIONAL_ID_ENC_KEY = '';
    await post('registrations', form).expect(503);
    process.env.NATIONAL_ID_ENC_KEY = saved;
    expect(rows).toHaveLength(0);
  });

  it('có khóa Turnstile mà không có token thì 403', async () => {
    process.env.TURNSTILE_SECRET_KEY = 'TEST';
    await post('registrations', form).expect(403);
    await post('consultations', form).expect(403);
    delete process.env.TURNSTILE_SECRET_KEY;
  });

  it('form công khai giới hạn 5 lần mỗi phút mỗi IP', async () => {
    const body = {
      fullName: 'Thử',
      phone: '0900000000',
      consent: true,
    };
    for (let i = 0; i < 5; i++) await post('consultations', body).expect(201);
    await post('consultations', body).expect(429);
  });

  it('tra cứu chỉ trả trạng thái cơ bản; sai số điện thoại trả 404', async () => {
    const { body } = await post('registrations', form).expect(201);
    const found = await post('lookup', {
      code: body.code.toLowerCase(),
      phone: form.phone,
    }).expect(200);
    expect(Object.keys(found.body).sort()).toEqual([
      'code',
      'course',
      'createdAt',
      'status',
    ]);
    await post('lookup', { code: body.code, phone: '0911111111' }).expect(404);
  });

  it('chỉ Admin và Tư vấn đọc được hồ sơ', async () => {
    await server().get('/api/admissions/registrations').expect(401);
    for (const role of ['ACCOUNTANT', 'TEACHER', 'STUDENT'] as const) {
      const cookie = await as(role);
      for (const path of ['registrations', 'registrations/1', 'consultations'])
        await server()
          .get(`/api/admissions/${path}`)
          .set('Cookie', cookie)
          .expect(403);
    }
  });

  it('Tư vấn không duyệt, không tạo tài khoản, không ghi danh', async () => {
    await post('registrations', form).expect(201);
    rows[0].status = 'DOCUMENTS_RECEIVED';
    const cookie = await as('CONSULTANT');
    const detail = await server()
      .get('/api/admissions/registrations/1')
      .set('Cookie', cookie)
      .expect(200);
    expect(detail.body.nationalId).toBe(`${NATIONAL_ID.slice(0, 6)}******`); // BR24: tư vấn viên chỉ thấy bản che
    expect(detail.body.nationalIdEnc).toBeUndefined();
    expect(detail.body.nationalIdHash).toBeUndefined();
    expect(detail.body.next).toEqual(['DOCUMENTS_PENDING', 'CANCELLED']);
    const path = '/api/admissions/registrations/1';
    await server()
      .patch(`${path}/status`)
      .set('Cookie', cookie)
      .send({ status: 'APPROVED' })
      .expect(400);
    for (const action of ['account', 'enroll'])
      await server()
        .post(`${path}/${action}`)
        .set('Cookie', cookie)
        .send({})
        .expect(403);
    await server()
      .post('/api/admissions/classes')
      .set('Cookie', cookie)
      .send({})
      .expect(403);
  });

  it('chỉ Admin xem CCCD đầy đủ; cả hai thấy cảnh báo trùng mà không lộ số', async () => {
    await post('registrations', form).expect(201);
    rows.push({ ...rows[0], id: 2, code: 'MHTRUNG01', status: 'CANCELLED' }); // hồ sơ cũ đã hủy cùng CCCD
    const get = async (role: (typeof KHOA_VAI_TRO)[number]) =>
      (await server().get('/api/admissions/registrations/1').set('Cookie', await as(role)).expect(200)).body;
    expect((await get('ADMIN')).nationalId).toBe(NATIONAL_ID);
    const consultant = await get('CONSULTANT');
    expect(consultant.duplicates).toEqual([{ code: 'MHTRUNG01', status: 'CANCELLED' }]);
    expect(JSON.stringify(consultant)).not.toContain(NATIONAL_ID);
  });

  it('Admin: duyệt, tạo tài khoản Gmail, ghi danh vào đúng lớp', async () => {
    await post('registrations', form).expect(201);
    const cookie = await as('ADMIN');
    const path = '/api/admissions/registrations/1';
    const call = (action: string, body: object) =>
      server().post(`${path}/${action}`).set('Cookie', cookie).send(body);

    await call('account', { email: 'test_dangky@gmail.com' }).expect(400);
    rows[0].status = 'APPROVED';
    await call('enroll', { classId: 7 }).expect(400); // chưa có tài khoản
    await call('account', { email: 'x@yahoo.com' }).expect(400);
    const account = await call('account', {
      email: 'test_dangky@gmail.com',
    }).expect(201);
    expect(account.body.password).toHaveLength(12);
    expect(users.at(-1).passwordHash).not.toBe(account.body.password);

    await call('enroll', { classId: 8 }).expect(400); // lớp hạng khác
    await call('enroll', { classId: 7 }).expect(204);
    expect(rows[0].status).toBe('ASSIGNED');
    expect(enrolled).toHaveBeenCalledWith({
      data: { studentId: 9, registrationId: 1, classId: 7 },
    });
    expect(logs.mock.calls.at(-1)![0].data).toMatchObject({
      oldStatus: 'APPROVED',
      newStatus: 'ASSIGNED',
    });
  });

  it('lớp, đợt khai giảng: chỉ Admin; không xóa lớp có học viên', async () => {
    const consultant = await as('CONSULTANT');
    for (const req of [
      server().delete('/api/admissions/classes/7'),
      server().put('/api/admissions/classes/7'),
      server().post('/api/admissions/intakes'),
      server().put('/api/admissions/intakes/1'),
    ])
      await req.set('Cookie', consultant).send({}).expect(403);
    const admin = await as('ADMIN');
    await server()
      .delete('/api/admissions/classes/7')
      .set('Cookie', admin)
      .expect(409);
  });

  it('bảng chuyển trạng thái và tuổi dự thi', () => {
    expect(trangThaiTiepTheo('NEW', 'CONSULTANT')).toEqual([
      'CONSULTED',
      'CANCELLED',
    ]);
    expect(trangThaiTiepTheo('APPROVED', 'CONSULTANT')).toEqual([]);
    expect(trangThaiTiepTheo('ASSIGNED', 'ADMIN')).toEqual([]);
    expect(trangThaiTiepTheo('NEW', 'ACCOUNTANT')).toEqual([]);
    const start = new Date('2026-12-09');
    expect(duTuoi(new Date('2009-02-24'), 18, start)).toBe(true);
    expect(duTuoi(new Date('2009-02-25'), 18, start)).toBe(false);
  });
});
