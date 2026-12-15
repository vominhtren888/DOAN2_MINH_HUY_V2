import type { Prisma } from '@prisma/client';
import { tienDoDat, type PhienDatRutGon } from '../dat/logic-dat.js';
import { balance, lichDongPhi } from '../thanh-toan/logic-thanh-toan.js';
import { DA_HOC_XONG, locBaiHoc } from '../hoc-vien/hoc-vien.controller.js';

export const LY_THUYET_TOI_THIEU_PHAN_TRAM = 70; // BR17: >= 70% bài học (BR04) và có ít nhất một bài thi thử đạt
export const DIEM_MO_PHONG_TOI_THIEU = 5;

type DauVao = {
  theoryDone: number;
  theoryTotal: number;
  mockPassed: boolean;
  datDone: boolean;
  simulationScore: number | null;
  tuitionTotal: number;
  tuitionDebt: number;
  teacherReady: boolean;
};

// 4 điều kiện dự thi + xác nhận tay lái của giáo viên; duyệt chỉ khi tất cả đạt
export function kiemTraDieuKien(i: DauVao) {
  const percent = i.theoryTotal ? Math.floor((i.theoryDone * 100) / i.theoryTotal) : 0;
  const conditions = {
    theory: {
      ok: i.theoryTotal > 0 && percent >= LY_THUYET_TOI_THIEU_PHAN_TRAM && i.mockPassed,
      done: i.theoryDone,
      total: i.theoryTotal,
      percent,
      mockPassed: i.mockPassed,
    },
    dat: { ok: i.datDone },
    simulation: { ok: i.simulationScore !== null && i.simulationScore >= DIEM_MO_PHONG_TOI_THIEU, score: i.simulationScore },
    tuition: { ok: i.tuitionTotal > 0 && i.tuitionDebt === 0, debt: i.tuitionDebt },
  };
  const allConditionsMet = Object.values(conditions).every((c) => c.ok);
  return { ...conditions, teacherReady: i.teacherReady, allMet: allConditionsMet && i.teacherReady };
}

export type DieuKienDuThi = ReturnType<typeof kiemTraDieuKien>;

const truongGhiDanh = {
  id: true,
  examAttempts: { where: { passed: true }, select: { id: true }, take: 1 },
  progress: { where: DA_HOC_XONG, select: { lessonId: true } },
  datSessions: {
    select: { source: true, verification: true, distanceMeters: true, durationSeconds: true, nightSeconds: true },
  },
  registration: {
    select: {
      feeSchedule: true,
      payments: { select: { installment: true, amount: true, status: true } },
      course: {
        select: {
          licenseClassCode: true,
          transmission: true,
          installments: { select: { order: true, amount: true } },
        },
      },
    },
  },
} as const;

// Tính cho nhiều dòng exam_registrations cùng lúc; trả Map theo id dòng
export async function taiDieuKien(
  db: Prisma.TransactionClient,
  rows: { id: number; enrollmentId: number; simulationScore: Prisma.Decimal | null; teacherReadinessConfirmed: boolean }[],
) {
  const result = new Map<number, DieuKienDuThi>();
  if (!rows.length) return result;
  const [enrollments, requirements] = await Promise.all([
    db.enrollment.findMany({ where: { id: { in: rows.map((r) => r.enrollmentId) } }, select: truongGhiDanh }),
    db.datRequirement.findMany(),
  ]);
  const lessonTotals = new Map<string, number>();
  for (const code of new Set(enrollments.map((e) => e.registration.course.licenseClassCode)))
    lessonTotals.set(code, await db.lesson.count({ where: locBaiHoc(code) }));
  for (const row of rows) {
    const e = enrollments.find((x) => x.id === row.enrollmentId);
    if (!e) continue;
    const { course, feeSchedule, payments } = e.registration;
    const req = requirements.find(
      (r) => r.licenseClassCode === course.licenseClassCode && r.transmission === course.transmission,
    );
    const money = balance(lichDongPhi(feeSchedule, course.installments), payments);
    result.set(
      row.id,
      kiemTraDieuKien({
        theoryDone: e.progress.length,
        theoryTotal: lessonTotals.get(course.licenseClassCode) ?? 0,
        mockPassed: e.examAttempts.length > 0,
        datDone: tienDoDat(e.datSessions as PhienDatRutGon[], req ?? null).counted.done,
        simulationScore: row.simulationScore === null ? null : Number(row.simulationScore),
        tuitionTotal: money.total,
        tuitionDebt: money.debt,
        teacherReady: row.teacherReadinessConfirmed,
      }),
    );
  }
  return result;
}
