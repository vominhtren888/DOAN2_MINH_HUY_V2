import { jest } from '@jest/globals';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PayOS } from '@payos/node';
import bcrypt from 'bcrypt';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { KHOA_PAYOS } from '../src/thanh-toan/payos.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

// Dữ liệu TEST trong bộ nhớ, không gọi PayOS thật. Khóa dưới đây chỉ để ký thử, không phải khóa thật.
const PASSWORD = 'mat-khau-TEST-123';
const CHECKSUM = 'TEST-checksum-key-khong-that';
const KHOA_VAI_TRO = ['ADMIN', 'CONSULTANT', 'ACCOUNTANT', 'TEACHER', 'STUDENT'] as const;
type Role = (typeof KHOA_VAI_TRO)[number];

// Hồ sơ 1 của học viên user 5 (đăng nhập được), hồ sơ 2 của học viên user 6
const B = [8_250_000, 8_250_000];
const registrations = [
  { id: 1, studentUserId: 5, code: 'TEST-001', fullName: 'TEST Học viên 5', status: 'APPROVED', feeSchedule: B },
  { id: 2, studentUserId: 6, code: 'TEST-002', fullName: 'TEST Học viên 6', status: 'APPROVED', feeSchedule: B },
];
const course = { licenseClassCode: 'B', transmission: 'AUTO', installments: [] };

const matchReg = (r: (typeof registrations)[number], where: any): boolean =>
  Object.entries<any>(where ?? {}).every(([key, value]) => {
    if (key === 'AND') return value.every((w: any) => matchReg(r, w));
    if (key === 'id') return r.id === value;
    if (key === 'enrollment') return r.studentUserId === value.student.userId;
    if (key === 'status') return !value.notIn.includes(r.status);
    return false;
  });

describe('Học phí và PayOS (e2e)', () => {
  let app: INestApplication<App>;
  let users: any[];
  let payments: any[];
  const signer = new PayOS({ clientId: 'TEST', apiKey: 'TEST', checksumKey: CHECKSUM });
  const createLink = jest.fn(async (body: any) => ({ checkoutUrl: `https://pay.test/${body.orderCode}`, qrCode: 'QR-TEST' }));
  const getLink = jest.fn<(orderCode: number) => Promise<any>>();
  const auditLog = jest.fn<(args: any) => Promise<unknown>>();
  const audits = (action: string) => auditLog.mock.calls.filter(([a]) => a.data.action === action);
  const byWhere = (where: any) => users.find((u) => u.id === where.id || u.email === where.email) ?? null;
  const shape = (r: (typeof registrations)[number]) => ({
    ...r,
    phone: '0000000000',
    course,
    payments: payments.filter((p) => p.registrationId === r.id),
  });
  const matchPayment = (p: any, where: any) =>
    Object.entries<any>(where).every(([key, value]) => {
      if (key === 'registration') return matchReg(registrations.find((r) => r.id === p.registrationId)!, value);
      if (value && typeof value === 'object' && 'not' in value) return p[key] !== value.not;
      return p[key] === value;
    });

  let plan: { tuition: number; installments: any[] };
  const prisma: any = {
    course: {
      findUnique: async ({ where }: any) => (where.id === 1 ? plan : null),
      update: async ({ data }: any) => Object.assign(plan, data),
    },
    feeInstallment: {
      deleteMany: async () => (plan.installments = []),
      createMany: async ({ data }: any) => plan.installments.push(...data),
    },
    $transaction: (fn: (tx: unknown) => unknown) => fn(prisma),
    auditLog: { create: auditLog },
    user: {
      findUnique: async ({ where }: any) => byWhere(where),
      findUniqueOrThrow: async ({ where }: any) => byWhere(where),
    },
    setting: { findMany: async () => [] },
    enrollment: {
      findUnique: async ({ where }: any) => {
        const r = registrations.find((x) => x.id === where.registrationId);
        return r ? { student: { userId: r.studentUserId } } : null;
      },
    },
    registration: {
      updateMany: jest.fn(async () => ({ count: 0 })),
      findMany: async ({ where }: any) => registrations.filter((r) => matchReg(r, where)).map(shape),
      findFirst: async ({ where }: any) => registrations.filter((r) => matchReg(r, where)).map(shape)[0] ?? null,
      findUnique: async ({ where }: any) => {
        const r = registrations.find((x) => x.id === where.id);
        return r ? shape(r) : null;
      },
    },
    payment: {
      create: async ({ data }: any) => {
        const id = payments.length + 1;
        const row = { id, orderCode: 1000 + id, status: 'PENDING', checkoutUrl: null, paidAt: null, createdAt: new Date(), ...data };
        payments.push(row);
        return row;
      },
      update: async ({ where, data }: any) => Object.assign(payments.find((p) => p.id === where.id), data),
      updateMany: async ({ where, data }: any) => {
        const p = payments.find((x) => matchPayment(x, where));
        if (p) Object.assign(p, data);
        return { count: p ? 1 : 0 };
      },
      findUnique: async ({ where }: any) => payments.find((p) => (where.id ? p.id === where.id : p.orderCode === where.orderCode)) ?? null,
      findFirst: async ({ where }: any) => payments.find((p) => matchPayment(p, where)) ?? null,
      findMany: async () => payments,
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
    payments = [];
    plan = { tuition: 16_500_000, installments: B.map((amount, i) => ({ order: i + 1, amount })) };
    prisma.registration.updateMany.mockClear();
    auditLog.mockClear();
    createLink.mockClear();
    getLink.mockReset();
    const fixture = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue(prisma)
      // Kiểm chữ ký bằng SDK thật (không cần mạng); tạo link dùng hàm giả
      .overrideProvider(KHOA_PAYOS)
      .useValue({ webhooks: signer.webhooks, paymentRequests: { create: createLink, get: getLink } })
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
  const payData = (orderCode: number, amount: number) => ({
    orderCode,
    amount,
    description: `HP ${orderCode}`,
    accountNumber: '0000000000',
    reference: `REF-TEST-${orderCode}`,
    transactionDateTime: '2026-12-20 08:15:00',
    currency: 'VND',
    paymentLinkId: 'link-test',
    code: '00',
    desc: 'success',
  });
  const signed = async (data: object) => ({
    code: '00',
    desc: 'success',
    success: true,
    data,
    signature: await signer.crypto.createSignatureFromObj(data, CHECKSUM),
  });
  const webhook = (body: object) => server().post('/api/payments/payos/webhook').send(body);
  // Học viên tạo link đóng đợt 1; trả về orderCode
  const openLink = async () => {
    const res = await server()
      .post('/api/payments/payos')
      .set('Cookie', await as('STUDENT'))
      .send({ registrationId: 1, option: 'INSTALLMENT', amount: 1000 }) // amount gửi lên bị bỏ qua
      .expect(201);
    return res.body.orderCode as number;
  };

  describe('tạo giao dịch', () => {
    it('số tiền lấy từ database, ghi PENDING trước khi gọi PayOS', async () => {
      const orderCode = await openLink();
      expect(payments[0]).toMatchObject({ orderCode, amount: 8_250_000, installment: 1, channel: 'PAYOS', checkoutUrl: `https://pay.test/${orderCode}` });
      expect(createLink).toHaveBeenCalledWith(expect.objectContaining({ orderCode, amount: 8_250_000 }));
    });

    it('trang kết quả chỉ đọc database: chưa có webhook thì vẫn PENDING', async () => {
      const orderCode = await openLink();
      const res = await server().get(`/api/payments/orders/${orderCode}`).set('Cookie', await as('STUDENT')).expect(200);
      expect(res.body.status).toBe('PENDING');
      expect(payments[0].status).toBe('PENDING');
    });
  });

  describe('webhook', () => {
    it('sai chữ ký: 400, không đổi trạng thái', async () => {
      const orderCode = await openLink();
      const body = await signed(payData(orderCode, 8_250_000));
      await webhook({ ...body, data: { ...body.data, reference: 'REF-SUA' } }).expect(400);
      await webhook({ ...body, signature: 'abc' }).expect(400);
      expect(payments[0].status).toBe('PENDING');
      expect(audits('PAYOS_PAID')).toHaveLength(0);
    });

    it('sai số tiền (chữ ký đúng): không ghi nhận, ghi ghiNhatKy để đối soát', async () => {
      const orderCode = await openLink();
      const res = await webhook(await signed(payData(orderCode, 1_000))).expect(200);
      expect(res.body.result).toBe('AMOUNT_MISMATCH');
      expect(payments[0].status).toBe('PENDING');
      expect(audits('PAYOS_AMOUNT_MISMATCH')).toHaveLength(1);
    });

    it('orderCode không tồn tại: 200, không tạo gì', async () => {
      const res = await webhook(await signed(payData(999_999, 8_250_000))).expect(200);
      expect(res.body.result).toBe('UNKNOWN_ORDER');
      expect(payments).toHaveLength(0);
    });

    it('gửi lặp: chỉ ghi nhận một lần (idempotent)', async () => {
      const orderCode = await openLink();
      const body = await signed(payData(orderCode, 8_250_000));
      expect((await webhook(body).expect(200)).body.result).toBe('PAID');
      const paidAt = payments[0].paidAt;
      expect((await webhook(body).expect(200)).body.result).toBe('ALREADY_PAID');
      expect(payments[0]).toMatchObject({ status: 'PAID', transactionRef: `REF-TEST-${orderCode}` });
      expect(payments[0].paidAt).toBe(paidAt);
      expect(audits('PAYOS_PAID')).toHaveLength(1);

      const me = await server().get('/api/payments/me').set('Cookie', await as('STUDENT')).expect(200);
      expect(me.body[0]).toMatchObject({ paid: 8_250_000, debt: 8_250_000 });
    });
  });

  describe('đối soát chủ động', () => {
    const paidLink = (orderCode: number, amountPaid: number) => ({
      id: 'link-test',
      orderCode,
      amount: 8_250_000,
      amountPaid,
      status: 'PAID',
      transactions: [{ reference: `REF-SYNC-${orderCode}`, amount: amountPaid, transactionDateTime: '2026-12-20 08:15:00' }],
    });
    const sync = (orderCode: number, cookie: string) => server().post(`/api/payments/payos/sync/${orderCode}`).set('Cookie', cookie);

    it('PayOS báo PAID: ghi nhận một lần, gọi lại và webhook đến sau không cộng trùng', async () => {
      const orderCode = await openLink();
      getLink.mockResolvedValue(paidLink(orderCode, 8_250_000));
      const student = await as('STUDENT');
      const first = await sync(orderCode, student).expect(200);
      expect(first.body).toMatchObject({ status: 'PAID', payosStatus: 'PAID' });
      expect(payments[0]).toMatchObject({ status: 'PAID', transactionRef: `REF-SYNC-${orderCode}` });
      await sync(orderCode, student).expect(200);
      expect((await webhook(await signed(payData(orderCode, 8_250_000))).expect(200)).body.result).toBe('ALREADY_PAID');
      expect(audits('PAYOS_PAID')).toHaveLength(1);
      expect(getLink).toHaveBeenCalledTimes(1); // lần 2 đã PAID trong database, không hỏi PayOS nữa
      const me = await server().get('/api/payments/me').set('Cookie', student).expect(200);
      expect(me.body[0]).toMatchObject({ paid: 8_250_000, activated: true });
    });

    it('webhook đến trước: đối soát không cộng thêm', async () => {
      const orderCode = await openLink();
      await webhook(await signed(payData(orderCode, 8_250_000))).expect(200);
      await sync(orderCode, await as('STUDENT')).expect(200);
      expect(audits('PAYOS_PAID')).toHaveLength(1);
      expect(getLink).not.toHaveBeenCalled();
    });

    it('chưa thanh toán hoặc thiếu tiền: trả trạng thái PayOS, không đổi tiền', async () => {
      const orderCode = await openLink();
      for (const status of ['PENDING', 'CANCELLED', 'EXPIRED']) {
        getLink.mockResolvedValue({ ...paidLink(orderCode, 0), status });
        const res = await sync(orderCode, await as('STUDENT')).expect(200);
        expect(res.body).toMatchObject({ status: 'PENDING', payosStatus: status });
      }
      getLink.mockResolvedValue(paidLink(orderCode, 1_000));
      await sync(orderCode, await as('STUDENT')).expect(200);
      expect(payments[0].status).toBe('PENDING');
      expect(audits('PAYOS_AMOUNT_MISMATCH')).toHaveLength(1);
    });

    it('PayOS lỗi: 502, không đổi trạng thái', async () => {
      const orderCode = await openLink();
      getLink.mockRejectedValue(new Error('mạng'));
      await sync(orderCode, await as('STUDENT')).expect(502);
      expect(payments[0].status).toBe('PENDING');
    });

    it('học viên khác 403, chưa đăng nhập 401, giáo viên 403, kế toán đối soát được', async () => {
      const orderCode = await openLink(); // của học viên 5
      getLink.mockResolvedValue(paidLink(orderCode, 8_250_000));
      await server().post(`/api/payments/payos/sync/${orderCode}`).expect(401);
      await sync(orderCode, await as('TEACHER')).expect(403);
      // đơn của hồ sơ 2 (học viên 6): học viên 5 không đối soát được
      payments.push({ id: 99, orderCode: 5099, registrationId: 2, channel: 'PAYOS', status: 'PENDING', amount: 8_250_000 });
      await sync(5099, await as('STUDENT')).expect(403);
      expect(getLink).not.toHaveBeenCalled();
      await sync(orderCode, await as('ACCOUNTANT')).expect(200);
      expect(payments[0].status).toBe('PAID');
    });
  });

  describe('phân quyền', () => {
    it('ACCOUNTANT ghi nhận tiền mặt, xem công nợ, đối soát, biên nhận', async () => {
      const accountant = await as('ACCOUNTANT');
      const cash = await server().post('/api/admin/payments/cash').set('Cookie', accountant).send({ registrationId: 2, option: 'INSTALLMENT', method: 'TIEN_MAT' }).expect(201);
      expect(payments[0]).toMatchObject({ channel: 'CASH', status: 'PAID', amount: 8_250_000, installment: 1, recordedById: 3 });
      await server().post('/api/admin/payments/cash').set('Cookie', accountant).send({ registrationId: 2, option: 'FULL', method: 'TIEN_MAT' }).expect(409);
      await server().post('/api/admin/payments/cash').set('Cookie', accountant).send({ registrationId: 2, option: 'INSTALLMENT', method: 'TIEN_MAT' }).expect(201);
      await server().post('/api/admin/payments/cash').set('Cookie', accountant).send({ registrationId: 2, option: 'INSTALLMENT', method: 'TIEN_MAT' }).expect(409);

      const debts = await server().get('/api/admin/payments/debts').set('Cookie', accountant).expect(200);
      expect(debts.body.find((r: any) => r.id === 2)).toMatchObject({ paid: 16_500_000, debt: 0 });
      const list = await server().get('/api/admin/payments?channel=CASH').set('Cookie', accountant).expect(200);
      expect(list.body.totals.cash).toBe(16_500_000);
      const receipt = await server().get(`/api/payments/receipts/${cash.body.id}`).set('Cookie', accountant).expect(200);
      expect(receipt.body.number).toBe(`BN-${cash.body.orderCode}`);
    });

    it('STUDENT chỉ thấy giao dịch, biên nhận của mình', async () => {
      await server().post('/api/admin/payments/cash').set('Cookie', await as('ACCOUNTANT')).send({ registrationId: 2, option: 'FULL', method: 'TIEN_MAT' }).expect(201);
      const other = payments[0];
      const student = await as('STUDENT');
      const me = await server().get('/api/payments/me').set('Cookie', student).expect(200);
      expect(me.body.map((r: any) => r.id)).toEqual([1]);
      await server().get(`/api/payments/receipts/${other.id}`).set('Cookie', student).expect(403);
      await server().get(`/api/payments/orders/${other.orderCode}`).set('Cookie', student).expect(403);
      await server().post('/api/payments/payos').set('Cookie', student).send({ registrationId: 2, option: 'FULL', method: 'TIEN_MAT' }).expect(403);
      await server().get('/api/admin/payments').set('Cookie', student).expect(403);
      await server().post('/api/admin/payments/cash').set('Cookie', student).send({ registrationId: 1, option: 'FULL', method: 'TIEN_MAT' }).expect(403);
      expect(createLink).not.toHaveBeenCalled();
    });

    it('CONSULTANT, TEACHER không vào được học phí', async () => {
      for (const role of ['CONSULTANT', 'TEACHER'] as const) {
        const cookie = await as(role);
        await server().get('/api/admin/payments').set('Cookie', cookie).expect(403);
        await server().get('/api/admin/payments/debts').set('Cookie', cookie).expect(403);
        await server().post('/api/admin/payments/cash').set('Cookie', cookie).send({ registrationId: 1, option: 'FULL', method: 'TIEN_MAT' }).expect(403);
        await server().get('/api/payments/me').set('Cookie', cookie).expect(403);
        await server().get('/api/payments/receipts/1').set('Cookie', cookie).expect(403);
      }
      expect(payments).toHaveLength(0);
    });
  });

  describe('khóa tính năng tới khi đóng đủ đợt 1', () => {
    let cookieHocVien: string | undefined;
    let cookieKeToan: string | undefined;
    beforeEach(() => (cookieHocVien = cookieKeToan = undefined));
    const tien = async (registrationId: number, amount: number, extra: object = {}) =>
      server()
        .post('/api/admin/payments/cash')
        .set('Cookie', (cookieKeToan ??= await as('ACCOUNTANT')))
        .send({ registrationId, amount, method: 'TIEN_MAT', ...extra });
    // Đăng nhập một lần mỗi ca (giới hạn tốc độ đăng nhập)
    const traCuu = async (path: string) => server().get(path).set('Cookie', (cookieHocVien ??= await as('STUDENT')));
    const daKichHoat = async () => (await traCuu('/api/auth/me')).body.daKichHoat;

    it('chưa đóng tiền: đăng nhập, xem học phí được; học tập, đặt lịch bị 403 ACCOUNT_PENDING_ACTIVATION', async () => {
      expect(await daKichHoat()).toBe(false);
      const fees = await traCuu('/api/payments/me');
      expect(fees.status).toBe(200);
      expect(fees.body[0]).toMatchObject({ activated: false, debt: 16_500_000 });
      for (const path of ['/api/student/overview', '/api/student/theory', '/api/dat/progress', '/api/student/practice', '/api/student/exams']) {
        const res = await traCuu(path);
        expect(res.status).toBe(403);
        expect(res.body.code).toBe('ACCOUNT_PENDING_ACTIVATION');
      }
    });

    it('thu thiếu đợt 1: lưu đúng số tiền, công nợ trừ đúng, vẫn khóa; đủ đợt 1 thì mở', async () => {
      expect((await tien(1, 3_000_000, { receiptCode: 'PT-001' })).status).toBe(201);
      expect(payments[0]).toMatchObject({ amount: 3_000_000, installment: 1, channel: 'CASH', transactionRef: 'PT-001' });
      const fees = (await traCuu('/api/payments/me')).body[0];
      expect(fees).toMatchObject({ paid: 3_000_000, debt: 13_500_000, activated: false });
      expect((await traCuu('/api/student/overview')).status).toBe(403);

      expect((await tien(1, 5_250_000, { method: 'CHUYEN_KHOAN' })).status).toBe(201);
      expect(await daKichHoat()).toBe(true);
      expect((await traCuu('/api/student/overview')).status).not.toBe(403);
      expect(audits('RECORD_CASH_PAYMENT').map(([a]) => a.data.after.method)).toEqual(['TIEN_MAT', 'CHUYEN_KHOAN']);
    });

    it('số tiền vượt công nợ hoặc ngày thu ở tương lai: từ chối', async () => {
      expect((await tien(1, 20_000_000)).status).toBe(409);
      expect((await tien(1, 1_000_000, { paidDate: '2099-01-01' })).status).toBe(400);
      expect(payments).toHaveLength(0);
    });

    it('PayOS thành công đủ đợt 1 thì tự kích hoạt', async () => {
      const orderCode = await openLink();
      expect(await daKichHoat()).toBe(false);
      await webhook(await signed(payData(orderCode, 8_250_000))).expect(200);
      expect(await daKichHoat()).toBe(true);
    });

    it('đã thu đủ đợt 1 bằng tiền mặt: link PayOS mới chỉ là đợt 2, đã đủ cả hai thì chặn', async () => {
      await tien(1, 8_250_000);
      const student = await as('STUDENT');
      const res = await server().post('/api/payments/payos').set('Cookie', student).send({ registrationId: 1, option: 'INSTALLMENT' }).expect(201);
      expect(createLink).toHaveBeenCalledWith(expect.objectContaining({ amount: 8_250_000 }));
      expect(payments.find((p) => p.orderCode === res.body.orderCode)).toMatchObject({ installment: 2 });
      await tien(1, 8_250_000);
      await server().post('/api/payments/payos').set('Cookie', student).send({ registrationId: 1, option: 'INSTALLMENT' }).expect(409);
      await server().post('/api/payments/payos').set('Cookie', student).send({ registrationId: 1, option: 'FULL' }).expect(409);
    });

    it('webhook cũ đến sau khi đã thu tiền mặt: ghi nhận một lần, báo thu thừa để đối soát', async () => {
      const orderCode = await openLink(); // link đợt 1
      await tien(1, 8_250_000);
      const body = await signed(payData(orderCode, 8_250_000));
      expect((await webhook(body).expect(200)).body.result).toBe('PAID');
      expect((await webhook(body).expect(200)).body.result).toBe('ALREADY_PAID');
      const fees = (await traCuu('/api/payments/me')).body[0];
      expect(fees).toMatchObject({ paid: 16_500_000, overpaid: 0 });
      expect(payments.filter((p) => p.status === 'PAID')).toHaveLength(2);
    });

    it('hủy phiếu thu: giữ dòng, ghi lý do, khóa lại; hủy lần hai hoặc phiếu PayOS bị từ chối', async () => {
      await tien(1, 8_250_000);
      const accountant = await as('ACCOUNTANT');
      await server().post('/api/admin/payments/cash/1/cancel').set('Cookie', accountant).send({}).expect(400);
      await server().post('/api/admin/payments/cash/1/cancel').set('Cookie', accountant).send({ reason: 'Nhập nhầm số tiền' }).expect(201);
      expect(payments[0].status).toBe('CANCELLED');
      expect(audits('CANCEL_CASH_PAYMENT')[0][0].data.after).toMatchObject({ reason: 'Nhập nhầm số tiền', amount: 8_250_000 });
      expect(await daKichHoat()).toBe(false);
      await server().post('/api/admin/payments/cash/1/cancel').set('Cookie', accountant).send({ reason: 'x' }).expect(409);
      await server().post('/api/admin/payments/cash/1/cancel').set('Cookie', await as('STUDENT')).send({ reason: 'x' }).expect(403);
    });

    it('truy cập chéo ID: học viên chưa kích hoạt không đọc được hồ sơ, biên nhận của người khác', async () => {
      await tien(2, 8_250_000);
      const student = await as('STUDENT');
      await server().get(`/api/payments/receipts/${payments[0].id}`).set('Cookie', student).expect(403);
      await server().post('/api/payments/payos').set('Cookie', student).send({ registrationId: 2, option: 'INSTALLMENT' }).expect(403);
      expect(createLink).not.toHaveBeenCalled();
    });
  });

  describe('Sửa học phí, đợt đóng (AD12, BR26)', () => {
    const body = {
      tuition: 18_000_000,
      installments: [
        { amount: 9_000_000, dueNote: 'TEST đợt 1' },
        { amount: 9_000_000, dueNote: 'TEST đợt 2' },
      ],
    };
    const put = async (role: Role, data: object = body, id = 1) =>
      server().put(`/api/admin/payments/fee-plans/${id}`).set('Cookie', await as(role)).send(data);

    it('Admin đổi giá; hồ sơ cũ giữ nguyên feeSchedule', async () => {
      expect((await put('ADMIN')).status).toBe(200);
      expect(plan.tuition).toBe(18_000_000);
      expect(plan.installments.map((i) => i.amount)).toEqual([9_000_000, 9_000_000]);
      expect(registrations.map((r) => r.feeSchedule)).toEqual([B, B]);
      // Chỉ ghi vào hồ sơ chưa chốt giá, bằng giá cũ
      expect(prisma.registration.updateMany).toHaveBeenCalledWith({
        where: { courseId: 1, feeSchedule: { isEmpty: true } },
        data: { feeSchedule: B },
      });
      expect(audits('FEE_PLAN_UPDATE')).toHaveLength(1);
    });

    it('Vai trò khác nhận 403, không đổi giá', async () => {
      for (const role of ['ACCOUNTANT', 'CONSULTANT', 'TEACHER', 'STUDENT'] as const)
        expect((await put(role)).status).toBe(403);
      expect(plan.tuition).toBe(16_500_000);
    });

    it('Từ chối tổng đợt lệch, sai số đợt, gói không tồn tại', async () => {
      expect((await put('ADMIN', { ...body, tuition: 17_000_000 })).status).toBe(400);
      expect((await put('ADMIN', { tuition: 9_000_000, installments: [body.installments[0]] })).status).toBe(400);
      expect((await put('ADMIN', body, 99)).status).toBe(404);
      expect(plan.tuition).toBe(16_500_000);
    });
  });
});
