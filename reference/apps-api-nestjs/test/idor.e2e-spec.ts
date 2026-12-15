import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import bcrypt from 'bcrypt';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

// 11A: IDOR và leo thang đặc quyền trên mọi endpoint có tham số id. Prisma giả, không đụng database thật.
//
// Cách phát hiện: Prisma giả xem mệnh đề `where` của từng truy vấn.
// - Có ràng buộc theo người đang đăng nhập (khóa chứa "user" = id của họ): trả về rỗng, như thể bản ghi không thuộc về họ.
// - Không có ràng buộc: trả về một bản ghi "của người khác" (proxy rỗng).
// Endpoint lọc đúng sẽ trả 403/404. Endpoint lấy bản ghi theo id rồi quên kiểm tra chủ sở hữu sẽ trả 200 và bị bắt.

const PASSWORD = 'mat-khau-TEST-123';
const KHOA_VAI_TRO = ['ADMIN', 'CONSULTANT', 'ACCOUNTANT', 'TEACHER', 'STUDENT'] as const;
type Role = (typeof KHOA_VAI_TRO)[number];
const TESTED: Role[] = ['STUDENT', 'TEACHER', 'CONSULTANT', 'ACCOUNTANT'];
const ID = 9999; // id của bản ghi người khác; không trùng id tài khoản đăng nhập (1-5)

type Ep = { method: 'get' | 'post' | 'patch' | 'put' | 'delete'; path: string; body?: object };
// allowed: vai trò được vào endpoint nhưng chỉ với bản ghi của mình. Vai trò còn lại trong TESTED phải nhận 403.
// staff: vai trò được xem mọi bản ghi theo nghiệp vụ (không phải IDOR), chỉ kiểm tra không bị 403.
const ENDPOINTS: (Ep & { allowed?: Role[]; staff?: Role[]; ok?: number[] })[] = [
  { method: 'get', path: `/api/enrollments/${ID}`, allowed: ['TEACHER', 'STUDENT'] },
  { method: 'get', path: `/api/dat/progress/${ID}`, allowed: ['TEACHER', 'STUDENT'] },
  { method: 'get', path: `/api/student/exams/${ID}`, allowed: ['STUDENT'] },
  { method: 'post', path: `/api/student/exams/${ID}/submit`, body: { answers: [] }, allowed: ['STUDENT'] },
  // Đánh dấu đã đọc là thao tác idempotent: 204 hợp lệ nếu không ghi vào thông báo của người khác
  { method: 'post', path: `/api/notifications/${ID}/read`, allowed: TESTED, ok: [204, 403, 404] },
  { method: 'get', path: `/api/payments/orders/${ID}`, allowed: ['STUDENT'], staff: ['ACCOUNTANT'] },
  { method: 'get', path: `/api/payments/receipts/${ID}`, allowed: ['STUDENT'], staff: ['ACCOUNTANT'] },
  { method: 'get', path: `/api/payments/registrations/${ID}`, staff: ['ACCOUNTANT'] },
  { method: 'get', path: `/api/teacher/students/${ID}`, allowed: ['TEACHER'] },
  { method: 'post', path: `/api/teacher/practice/schedules/${ID}/confirm`, allowed: ['TEACHER'] },
  { method: 'post', path: `/api/teacher/practice/schedules/${ID}/session`, body: { attendance: 'PRESENT' }, allowed: ['TEACHER'] },
  { method: 'post', path: `/api/student/extra-bookings/${ID}/cancel`, allowed: ['STUDENT'], ok: [403, 404, 409] },
  { method: 'patch', path: `/api/student/documents/HEALTH_CERT`, body: { registrationId: ID, submitted: true }, allowed: ['STUDENT'] },
  { method: 'patch', path: `/api/teacher/availabilities/${ID}`, body: {}, allowed: ['TEACHER'] },
  { method: 'delete', path: `/api/teacher/availabilities/${ID}`, allowed: ['TEACHER'] },
  { method: 'post', path: `/api/teacher/exam-registrations/${ID}/readiness`, body: { ready: true }, allowed: ['TEACHER'] },
  // Nhắc nợ: ADMIN, ACCOUNTANT (kế toán chạy handler thật nên không thử ở đây)
  { method: 'post', path: `/api/admin/reminders/run-now`, staff: ['ACCOUNTANT'] },
  { method: 'get', path: `/api/admin/reminders/tuition-alerts`, staff: ['ACCOUNTANT'] },
  { method: 'get', path: `/api/admin/dat/sessions` },
  // Chỉ ADMIN
  { method: 'put', path: `/api/admin/payments/fee-plans/${ID}`, body: {} },
  { method: 'patch', path: `/api/users/${ID}/status`, body: { isActive: false } },
  { method: 'post', path: `/api/users/${ID}/reset-password`, body: { password: 'mat-khau-MOI-123' } },
  { method: 'patch', path: `/api/vehicles/${ID}`, body: {} },
  { method: 'delete', path: `/api/vehicles/${ID}` },
  { method: 'patch', path: `/api/admin/practice/schedules/${ID}`, body: {} },
  { method: 'post', path: `/api/admin/assignments/${ID}/end` },
  { method: 'patch', path: `/api/admin/cms/categories/${ID}`, body: {} },
  { method: 'delete', path: `/api/admin/cms/categories/${ID}` },
  { method: 'get', path: `/api/admin/cms/posts/${ID}` },
  { method: 'patch', path: `/api/admin/cms/posts/${ID}`, body: {} },
  { method: 'delete', path: `/api/admin/cms/posts/${ID}` },
  { method: 'patch', path: `/api/admin/cms/faqs/${ID}`, body: {} },
  { method: 'delete', path: `/api/admin/cms/faqs/${ID}` },
  { method: 'put', path: `/api/admin/cms/dat-requirements/B/MANUAL`, body: {} },
  { method: 'patch', path: `/api/admin/dat/providers/${ID}`, body: {} },
  { method: 'delete', path: `/api/admin/dat/providers/${ID}` },
  { method: 'patch', path: `/api/admin/dat/devices/${ID}`, body: {} },
  { method: 'delete', path: `/api/admin/dat/devices/${ID}` },
  { method: 'patch', path: `/api/admin/dat/sessions/${ID}`, body: {} },
  { method: 'put', path: `/api/admin/questions/${ID}`, body: {} },
  { method: 'patch', path: `/api/admin/questions/${ID}/active`, body: { isActive: false } },
  { method: 'put', path: `/api/admin/exam-configs/${ID}`, body: {} },
  { method: 'post', path: `/api/admin/exam-configs/${ID}/papers`, body: {} },
  { method: 'patch', path: `/api/admin/papers/${ID}/active`, body: { isActive: false } },
  { method: 'get', path: `/api/admin/exam-results/${ID}` },
];

// Bản ghi "của người khác": trường nào cũng có, không bằng giá trị thật nào, JSON hóa ra rỗng
const foreign = (): any =>
  new Proxy(function () {}, {
    get: (_t, k) => (k === 'then' || k === 'toJSON' || typeof k === 'symbol' ? undefined : k === 'length' ? 0 : foreign()),
    apply: () => foreign(),
    ownKeys: () => [],
  });

const scoped = (where: unknown, uid: number): boolean =>
  !!where &&
  typeof where === 'object' &&
  Object.entries(where).some(([k, v]) => (/user/i.test(k) && v === uid) || scoped(v, uid));

const WRITES = /^(create|createMany|update|updateMany|upsert|delete|deleteMany)$/;

describe('IDOR và leo thang đặc quyền (e2e)', () => {
  let app: INestApplication<App>;
  const users: any[] = [];
  const cookies = {} as Record<Role, string>;
  let current = 0; // id người gửi request đang chạy
  let calls: { model: string; op: string; scoped: boolean }[] = [];

  const model = (name: string) =>
    new Proxy(
      {},
      {
        get: (_t, op: string) => async (args: any = {}) => {
          const isScoped = scoped(args.where, current);
          calls.push({ model: name, op, scoped: isScoped });
          if (op.startsWith('findMany') || op === 'groupBy') return isScoped ? [] : [foreign()];
          if (op === 'count') return isScoped ? 0 : 1;
          if (op.endsWith('Many')) return { count: isScoped ? 0 : 1 };
          if (op.endsWith('OrThrow') && isScoped) throw Object.assign(new Error('not found'), { code: 'P2025' });
          return isScoped ? null : foreign();
        },
      },
    );

  const prisma: any = new Proxy(
    {
      user: {
        findUnique: async ({ where }: any) => users.find((u) => u.id === where.id || u.email === where.email) ?? null,
      },
      auditLog: { create: async () => ({}) },
    },
    {
      get: (target: any, k: string) => {
        if (k === '$transaction')
          return (arg: any) => (Array.isArray(arg) ? Promise.all(arg) : arg(prisma));
        if (k in target) return target[k];
        if (typeof k === 'string' && !k.startsWith('$') && k !== 'then') return (target[k] = model(k));
        return undefined;
      },
    },
  );

  beforeAll(async () => {
    const passwordHash = await bcrypt.hash(PASSWORD, 4);
    KHOA_VAI_TRO.forEach((role, i) =>
      users.push({ id: i + 1, email: `${role.toLowerCase()}@minhhuy.test`, name: `TEST ${role}`, role, isActive: true, passwordHash }),
    );
    const fixture = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue(prisma)
      .compile();
    app = fixture.createNestApplication();
    await app.init();
    for (const role of KHOA_VAI_TRO) {
      const res = await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ email: `${role.toLowerCase()}@minhhuy.test`, password: PASSWORD })
        .expect(200);
      cookies[role] = res.headers['set-cookie'][0].split(';')[0];
    }
  });

  afterAll(() => app.close());

  const send = async (ep: Ep, role?: Role) => {
    current = role ? users.find((u) => u.role === role).id : 0;
    calls = [];
    const req = request(app.getHttpServer())[ep.method](ep.path);
    if (role) req.set('Cookie', cookies[role]);
    return ep.body ? req.send(ep.body) : req;
  };
  const label = (ep: Ep) => `${ep.method.toUpperCase()} ${ep.path}`;
  // Ngoài bước xác thực tài khoản (user, auditLog), không truy vấn nào được chạm database
  const dataCalls = () => calls.filter((c) => c.model !== 'user' && c.model !== 'auditLog');

  describe('chưa đăng nhập: 401', () => {
    it.each(ENDPOINTS.map((ep) => [label(ep), ep] as const))('%s', async (_l, ep) => {
      expect((await send(ep)).status).toBe(401);
    });
  });

  const forbidden = ENDPOINTS.flatMap((ep) =>
    TESTED.filter((r) => !ep.allowed?.includes(r) && !ep.staff?.includes(r)).map((role) => [role, label(ep), ep] as const),
  );
  describe('vai trò không có quyền: 403 trước khi đọc dữ liệu', () => {
    it.each(forbidden)('%s %s', async (role, _l, ep) => {
      const res = await send(ep, role);
      expect(res.status).toBe(403);
      expect(dataCalls()).toEqual([]);
    });
  });

  const owned = ENDPOINTS.flatMap((ep) => (ep.allowed ?? []).map((role) => [role, label(ep), ep] as const));
  describe('bản ghi của người khác: 403/404, không lộ dữ liệu, không ghi', () => {
    it.each(owned)('%s %s', async (role, _l, ep) => {
      const res = await send(ep, role);
      expect(ep.ok ?? [403, 404]).toContain(res.status);
      expect(JSON.stringify(res.body ?? '')).not.toMatch(/"(id|name|email|phone|idNumber|dateOfBirth)"/);
      expect(dataCalls().filter((c) => WRITES.test(c.op) && !c.scoped)).toEqual([]);
    });
  });
  // Luồng đúng của nhân viên (staff) đã có trong payments.e2e-spec; ở đây Prisma giả làm handler gọi PayOS thật nên bỏ qua.
});
