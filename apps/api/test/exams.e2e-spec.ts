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

// Áp `select` của Prisma lên dữ liệu giả, để test thấy đúng những trường API trả ra
function pick(value: any, select: any): any {
  if (!select || value == null) return value;
  if (Array.isArray(value)) return value.map((v) => pick(v, select));
  return Object.fromEntries(
    Object.entries<any>(select).flatMap(([key, rule]) =>
      rule && key in value ? [[key, pick(value[key], rule === true ? null : rule.select)]] : [],
    ),
  );
}

const config = {
  id: 1,
  licenseClassCode: 'B',
  effectiveFrom: new Date('2026-01-01'),
  questionCount: 3,
  criticalCount: 1,
  durationMinutes: 20,
  passScore: 2,
};
// Câu 1 là điểm liệt. Đáp án đúng: 11, 21, 31
const questions = [1, 2, 3].map((id) => ({
  id,
  content: `TEST câu ${id}`,
  imageUrl: null,
  isCritical: id === 1,
  isActive: true,
  explanation: `TEST giải thích ${id}`,
  answers: [
    { id: id * 10 + 1, content: 'Đúng', isCorrect: true },
    { id: id * 10 + 2, content: 'Sai', isCorrect: false },
  ],
}));

// Ghi danh 1: học viên 5, giáo viên 4. Ghi danh 2: học viên 6, giáo viên 7 (người khác)
const enrollments = [
  { id: 1, studentUserId: 5, teacherUserId: 4 },
  { id: 2, studentUserId: 6, teacherUserId: 7 },
];

const matchEnrollment = (row: (typeof enrollments)[number], where: any): boolean => {
  if (where.AND) return where.AND.every((w: any) => matchEnrollment(row, w));
  return Object.entries<any>(where).every(([key, value]) => {
    if (key === 'id') return row.id === value;
    if (key === 'student') return row.studentUserId === value.userId;
    if (key === 'registration') return true;
    if (key === 'assignments')
      return value.some.endedAt === null && row.teacherUserId === value.some.teacher.userId;
    return false;
  });
};

const enrollmentView = (row: (typeof enrollments)[number]) => ({
  id: row.id,
  status: 'STUDYING',
  enrolledAt: new Date(),
  student: { user: { name: `TEST học viên ${row.studentUserId}`, email: 'x@gmail.com' } },
  class: null,
  registration: { course: { licenseClassCode: 'B', transmission: 'AUTO' } },
  assignments: [{ startedAt: new Date() }],
  progress: [],
  examAttempts: [],
});

const kichHoat = { ...DA_KICH_HOAT };

describe('Thi thử, phân công, cổng giáo viên (e2e)', () => {
  let app: INestApplication<App>;
  let users: any[];
  let attempts: any[];
  let activeAssignment: any;
  const auditLog = jest.fn<(args: any) => Promise<unknown>>();
  const byWhere = (where: any) =>
    users.find((u) => u.id === where.id || u.email === where.email) ?? null;
  const attemptMatch = (a: any, where: any) =>
    a.id === where.id &&
    (!where.enrollment || enrollments.find((e) => e.id === a.enrollmentId)!.studentUserId === where.enrollment.student.userId);

  const prisma: any = {
    $transaction: (fn: (tx: unknown) => unknown) => fn(prisma),
    // Nộp bài ghi đáp án bằng một lệnh SQL: [mã câu[], đáp án chọn[], đúng[], mã lượt thi]
    $executeRaw: async (_sql: unknown, qids: number[], sels: (number | null)[], oks: boolean[], attemptId: number) => {
      const rows = attempts.find((a) => a.id === attemptId).answers;
      qids.forEach((q, i) => Object.assign(rows.find((x: any) => x.questionId === q), { selectedAnswerId: sels[i], isCorrect: oks[i] }));
      return qids.length;
    },
    auditLog: { create: auditLog },
    user: {
      findUnique: async ({ where }: any) => byWhere(where),
      findUniqueOrThrow: async ({ where }: any) => byWhere(where),
    },
    examConfig: {
      findFirst: async ({ where }: any) => (where.licenseClassCode === 'B' ? config : null),
      findUniqueOrThrow: async () => config,
    },
    examPaper: { findMany: async () => [], findFirst: async () => null },
    learningModule: { findMany: async () => [] },
    lesson: { findMany: async () => [] },
    question: {
      count: async () => questions.length,
      findMany: async ({ where, select }: any) =>
        pick(
          questions.filter(
            (q) =>
              (!where?.id?.in || where.id.in.includes(q.id)) &&
              (where?.isCritical === undefined || q.isCritical === where.isCritical),
          ),
          select,
        ),
      findFirst: async ({ where, select }: any) =>
        pick(questions.find((q) => q.id === where.id) ?? null, select),
    },
    enrollment: {
      findMany: async ({ where }: any) =>
        enrollments.filter((r) => matchEnrollment(r, where)).map(enrollmentView),
      findFirst: async ({ where }: any) => {
        const row = enrollments.find((r) => matchEnrollment(r, where));
        return row ? enrollmentView(row) : null;
      },
      findUnique: async ({ where }: any) => enrollments.find((r) => r.id === where.id) ?? null,
    },
    examAttempt: {
      findMany: async () => [],
      count: async ({ where }: any) => attempts.filter((a) => a.id === where.id).length,
      findFirst: async ({ where }: any) => attempts.find((a) => attemptMatch(a, where)) ?? null,
      create: async () => ({ id: 3 }),
      updateMany: async ({ where, data }: any) => {
        const a = attempts.find((x) => x.id === where.id && x.submittedAt === null);
        if (a) Object.assign(a, data);
        return { count: a ? 1 : 0 };
      },
    },
    examAttemptAnswer: {
      update: async ({ where, data }: any) =>
        Object.assign(
          attempts
            .find((a) => a.id === where.attemptId_questionId.attemptId)
            .answers.find((x: any) => x.questionId === where.attemptId_questionId.questionId),
          data,
        ),
    },
    teacherProfile: {
      findUnique: async ({ where }: any) =>
        ({
          40: { user: { role: 'TEACHER', isActive: true } },
          41: { user: { role: 'TEACHER', isActive: true } },
          42: { user: { role: 'TEACHER', isActive: false } },
        })[where.id as number] ?? null,
    },
    teacherAssignment: {
      findFirst: async () => activeAssignment,
      updateMany: jest.fn(async () => ({ count: activeAssignment ? 1 : 0 })),
      create: async () => ({ id: 9 }),
    },
  };

  const newAttempt = (id: number, enrollmentId: number) => ({
    id,
    enrollmentId,
    startedAt: new Date(),
    submittedAt: null,
    correctCount: null,
    failedCritical: null,
    passed: null,
    paper: null,
    examConfig: config,
    answers: questions.map((q) => ({
      questionId: q.id,
      selectedAnswerId: null,
      isCorrect: null,
    })),
  });

  beforeEach(async () => {
    Object.assign(kichHoat, DA_KICH_HOAT);
    const passwordHash = await bcrypt.hash(PASSWORD, 4);
    users = KHOA_VAI_TRO.map((role, i) => ({
      id: i + 1,
      email: `${role.toLowerCase()}@minhhuy.test`,
      name: `TEST ${role}`,
      role,
      isActive: true,
      passwordHash,
    }));
    attempts = [newAttempt(1, 1), newAttempt(2, 2)];
    activeAssignment = { teacherId: 40 };
    auditLog.mockClear();
    const fixture = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue(prisma)
      .overrideProvider(KichHoatService)
      .useValue(kichHoat)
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
  const leaks = (body: unknown) => /isCorrect|explanation|isCritical|correctAnswerId/.test(JSON.stringify(body));

  describe('thi thử công khai', () => {
    it('phát đề không kèm đáp án đúng, giải thích, điểm liệt', async () => {
      const res = await server().post('/api/exams/trial').send({ licenseClassCode: 'B' }).expect(201);
      expect(res.body.questions).toHaveLength(3);
      expect(res.body.questions[0].answers[0]).toEqual({ id: expect.any(Number), content: expect.any(String) });
      expect(leaks(res.body.questions)).toBe(false);
    });

    it('chỉ hạng B, C1; hạng chưa cấu hình báo 409', async () => {
      await server().post('/api/exams/trial').send({ licenseClassCode: 'A1' }).expect(400);
      await server().post('/api/exams/trial').send({ licenseClassCode: 'C1' }).expect(409);
    });

    it('nộp bài: đủ điểm nhưng sai câu điểm liệt là không đạt; có đáp án và giải thích', async () => {
      const { body } = await server().post('/api/exams/trial').send({ licenseClassCode: 'B' });
      const res = await server()
        .post('/api/exams/trial/submit')
        .send({
          token: body.token,
          answers: [
            { questionId: 1, answerId: 12 },
            { questionId: 2, answerId: 21 },
            { questionId: 3, answerId: 31 },
          ],
        })
        .expect(200);
      expect(res.body).toMatchObject({ correctCount: 2, failedCritical: true, passed: false });
      expect(res.body.questions.find((q: any) => q.id === 1)).toMatchObject({ correctAnswerId: 11, explanation: 'TEST giải thích 1' });
    });

    it('đáp án của câu khác bị coi là bỏ trống; token sửa tay bị từ chối', async () => {
      const { body } = await server().post('/api/exams/trial').send({ licenseClassCode: 'B' });
      const res = await server()
        .post('/api/exams/trial/submit')
        .send({ token: body.token, answers: [{ questionId: 2, answerId: 11 }] })
        .expect(200);
      expect(res.body.correctCount).toBe(0);
      await server()
        .post('/api/exams/trial/submit')
        .send({ token: `${body.token}x`, answers: [] })
        .expect(400);
    });
  });

  describe('học viên', () => {
    it('bài đang làm không có đáp án; bài của người khác trả 403', async () => {
      const cookie = await as('STUDENT');
      const own = await server().get('/api/student/exams/1').set('Cookie', cookie).expect(200);
      expect(own.body.questions).toHaveLength(3);
      expect(leaks(own.body.questions)).toBe(false);
      await server().get('/api/student/exams/2').set('Cookie', cookie).expect(403);
      await server().post('/api/student/exams/2/submit').set('Cookie', cookie).send({ answers: [] }).expect(403);
    });

    it('không bắt đầu thi bằng ghi danh của người khác', async () => {
      const cookie = await as('STUDENT');
      await server().post('/api/student/exams').set('Cookie', cookie).send({ enrollmentId: 2 }).expect(403);
      await server().post('/api/student/exams').set('Cookie', cookie).send({ enrollmentId: 1 }).expect(201);
    });

    it('nộp bài được chấm, lưu kết quả, nộp lần hai trả 409', async () => {
      const cookie = await as('STUDENT');
      const res = await server()
        .post('/api/student/exams/1/submit')
        .set('Cookie', cookie)
        .send({ answers: [1, 2, 3].map((q) => ({ questionId: q, answerId: q * 10 + 1 })) })
        .expect(200);
      expect(attempts[0]).toMatchObject({ correctCount: 3, passed: true, failedCritical: false });
      expect(attempts[0].answers.map((a: any) => [a.selectedAnswerId, a.isCorrect])).toEqual([[11, true], [21, true], [31, true]]);
      expect(res.body.questions[0].correctAnswerId).toBe(11);
      await server().post('/api/student/exams/1/submit').set('Cookie', cookie).send({ answers: [] }).expect(409);
    });

    it('nộp quá giờ thì bỏ câu trả lời gửi lên', async () => {
      attempts[0].startedAt = new Date(Date.now() - 60 * 60_000);
      const cookie = await as('STUDENT');
      await server()
        .post('/api/student/exams/1/submit')
        .set('Cookie', cookie)
        .send({ answers: [1, 2, 3].map((q) => ({ questionId: q, answerId: q * 10 + 1 })) })
        .expect(200);
      expect(attempts[0]).toMatchObject({ correctCount: 0, passed: false });
    });

    it('ôn tập: danh sách câu không kèm đáp án, kiểm tra từng câu ở server', async () => {
      const cookie = await as('STUDENT');
      const list = await server().get('/api/practice/questions?licenseClassCode=B').set('Cookie', cookie).expect(200);
      expect(leaks(list.body)).toBe(false);
      const check = await server()
        .post('/api/practice/check')
        .set('Cookie', cookie)
        .send({ questionId: 1, answerId: 12 })
        .expect(200);
      expect(check.body).toMatchObject({ correctAnswerId: 11, isCorrect: false, isCritical: true });
      await server().post('/api/practice/check').set('Cookie', cookie).send({ questionId: 1, answerId: 21 }).expect(400);
    });
  });

  describe('giáo viên chỉ thấy học viên được phân công', () => {
    it('học viên chưa kích hoạt (chưa đóng đủ đợt 1) không hiện trong danh sách, chi tiết 403', async () => {
      kichHoat.ghiDanh = async () => new Set<number>();
      const cookie = await as('TEACHER');
      expect((await server().get('/api/teacher/students').set('Cookie', cookie).expect(200)).body).toEqual([]);
      await server().get('/api/teacher/students/1').set('Cookie', cookie).expect(403);
    });

    it('danh sách chỉ có học viên của mình', async () => {
      const res = await server().get('/api/teacher/students').set('Cookie', await as('TEACHER')).expect(200);
      expect(res.body.map((r: any) => r.id)).toEqual([1]);
      // Web đọc theory.done/total: thiếu khóa này làm trang /teacher/students crash
      expect(res.body[0].theory).toEqual({ done: expect.any(Number), total: expect.any(Number) });
      expect(JSON.stringify(res.body)).not.toMatch(/nationalId|dateOfBirth|phone|address/);
    });

    it('xem học viên của giáo viên khác hoặc ID không có: 403', async () => {
      const cookie = await as('TEACHER');
      await server().get('/api/teacher/students/1').set('Cookie', cookie).expect(200);
      await server().get('/api/teacher/students/2').set('Cookie', cookie).expect(403);
      await server().get('/api/teacher/students/999').set('Cookie', cookie).expect(403);
    });

    it.each(['ADMIN', 'CONSULTANT', 'ACCOUNTANT', 'STUDENT'] as const)('%s không vào cổng giáo viên', async (role) => {
      await server().get('/api/teacher/students/1').set('Cookie', await as(role)).expect(403);
    });
  });

  describe('quản trị', () => {
    it.each([
      ['get', '/api/admin/questions'],
      ['post', '/api/admin/questions/import'],
      ['get', '/api/admin/exam-configs'],
      ['get', '/api/admin/exam-results'],
      ['get', '/api/admin/teachers'],
      ['post', '/api/admin/assignments'],
    ] as const)('chỉ Admin: %s %s', async (method, path) => {
      for (const role of ['CONSULTANT', 'ACCOUNTANT', 'TEACHER', 'STUDENT'] as const)
        await server()[method](path).set('Cookie', await as(role)).expect(403);
      await server()[method](path).expect(401);
    });

    it('đổi giáo viên: đóng phân công cũ, ghi nhật ký; trùng giáo viên 409; giáo viên bị khóa 400', async () => {
      const cookie = await as('ADMIN');
      await server().post('/api/admin/assignments').set('Cookie', cookie).send({ enrollmentId: 1, teacherId: 41 }).expect(201);
      expect(prisma.teacherAssignment.updateMany).toHaveBeenCalled();
      expect(auditLog.mock.calls.at(-1)?.[0].data).toMatchObject({ action: 'CHANGE_TEACHER', entity: 'Enrollment' });
      await server().post('/api/admin/assignments').set('Cookie', cookie).send({ enrollmentId: 1, teacherId: 40 }).expect(409);
      await server().post('/api/admin/assignments').set('Cookie', cookie).send({ enrollmentId: 1, teacherId: 42 }).expect(400);
      await server().post('/api/admin/assignments').set('Cookie', cookie).send({ enrollmentId: 999, teacherId: 41 }).expect(404);
    });

    it('câu hỏi phải có đúng một đáp án đúng, chỉ hạng B, C1', async () => {
      const cookie = await as('ADMIN');
      const base = { content: 'TEST', isCritical: false, licenseClassCodes: ['B'] };
      await server()
        .post('/api/admin/questions')
        .set('Cookie', cookie)
        .send({ ...base, answers: [{ content: 'a', isCorrect: true }, { content: 'b', isCorrect: true }] })
        .expect(400);
      await server()
        .post('/api/admin/questions')
        .set('Cookie', cookie)
        .send({ ...base, licenseClassCodes: ['A1'], answers: [{ content: 'a', isCorrect: true }, { content: 'b', isCorrect: false }] })
        .expect(400);
    });

    it('nhập CSV lỗi thì không nhập dòng nào và báo số dòng', async () => {
      const res = await server()
        .post('/api/admin/questions/import')
        .set('Cookie', await as('ADMIN'))
        .send({ csv: 'hang,chuong,diem_liet,cau_hoi,dap_an_1,dap_an_2,dap_an_3,dap_an_4,dap_an_dung\nA,C,,Q,a,b,,,1' })
        .expect(400);
      expect(res.body.message).toMatch(/Dòng 2/);
    });

    it('cấu hình đề: số câu đạt không lớn hơn số câu', async () => {
      await server()
        .post('/api/admin/exam-configs')
        .set('Cookie', await as('ADMIN'))
        .send({ licenseClassCode: 'B', effectiveFrom: '2027-03-01', questionCount: 50, criticalCount: 5, durationMinutes: 33, passScore: 51 })
        .expect(400);
    });
  });
});
