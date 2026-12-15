import { Controller, Get, Query } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsDateString, IsIn, IsInt, IsOptional, IsString, MaxLength, Min } from 'class-validator';
import { type NguoiDangNhap, NguoiHienTai, VaiTro } from '../xac-thuc/xac-thuc.js';
import { ThanhToanService } from '../thanh-toan/thanh-toan.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

class LocBaoCao {
  @IsOptional()
  @Type(() => Number)
  @IsIn([6, 12, 24])
  months?: number;
}

class LocNhatKy {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  actorId?: number;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  action?: string;

  @IsOptional()
  @IsDateString()
  from?: string; // YYYY-MM-DD, giờ Việt Nam

  @IsOptional()
  @IsDateString()
  to?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;
}

// Cột thời gian lưu UTC không múi giờ; đổi sang giờ Việt Nam trước khi gom theo tháng
const thang = (column: string) =>
  Prisma.raw(`to_char("${column}" AT TIME ZONE 'UTC' AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM')`);
const ngayVN = (day: string, end = false) => new Date(`${day.slice(0, 10)}T${end ? '23:59:59.999' : '00:00:00'}+07:00`);
const dauThang = (back: number) => {
  const now = new Date(Date.now() + 7 * 3600_000); // giờ Việt Nam
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - back + 1, 1) - 7 * 3600_000);
};
const CO_TRANG = 50;

type TheoThang = { thang: string; key: string | null; value: number };

@Controller('api')
export class BaoCaoController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly payments: ThanhToanService,
  ) {}

  // Tổng quan theo vai trò: tư vấn thấy tuyển sinh, kế toán thấy thu chi, Admin thấy hết
  @VaiTro('ADMIN', 'CONSULTANT', 'ACCOUNTANT')
  @Get('reports/dashboard')
  async tongQuan(@NguoiHienTai() user: NguoiDangNhap) {
    const thisMonth = dauThang(1);
    const admissions = user.role !== 'ACCOUNTANT';
    const finance = user.role !== 'CONSULTANT';
    const training = user.role === 'ADMIN';
    const [registrations, consultations, newThisMonth, revenue, pending, debts, students, teachers, practice, datPending] =
      await Promise.all([
        admissions ? this.prisma.registration.groupBy({ by: ['status'], _count: { _all: true } }) : null,
        admissions ? this.prisma.consultation.count({ where: { handled: false } }) : null,
        admissions ? this.prisma.registration.count({ where: { createdAt: { gte: thisMonth } } }) : null,
        finance
          ? this.prisma.payment.groupBy({ by: ['channel'], where: { status: 'PAID', paidAt: { gte: thisMonth } }, _sum: { amount: true } })
          : null,
        finance ? this.prisma.payment.count({ where: { status: 'PENDING', channel: 'PAYOS' } }) : null,
        finance ? this.payments.danhSach(user, { status: { notIn: ['CANCELLED', 'REJECTED'] } }) : null,
        training ? this.prisma.enrollment.count({ where: { status: 'STUDYING' } }) : null,
        training ? this.prisma.user.count({ where: { role: 'TEACHER', isActive: true } }) : null,
        training ? this.prisma.practiceSession.count({ where: { createdAt: { gte: thisMonth } } }) : null,
        training ? this.prisma.datSession.count({ where: { verification: 'UNVERIFIED' } }) : null,
      ]);
    return {
      admissions: admissions
        ? {
            byStatus: Object.fromEntries(registrations!.map((r) => [r.status, r._count._all])),
            newThisMonth,
            openConsultations: consultations,
          }
        : null,
      finance: finance
        ? {
            revenueThisMonth: Object.fromEntries(revenue!.map((r) => [r.channel, r._sum.amount ?? 0])),
            pendingPayos: pending,
            debt: debts!.reduce((sum, d) => sum + d.debt, 0),
            debtors: debts!.filter((d) => d.debt > 0).length,
          }
        : null,
      training: training ? { students, teachers, practiceThisMonth: practice, datUnverified: datPending } : null,
    };
  }

  // Báo cáo toàn trung tâm theo tháng (giờ Việt Nam)
  @VaiTro('ADMIN')
  @Get('reports/admin')
  async quanTri(@Query() q: LocBaoCao) {
    const from = dauThang(q.months ?? 12);
    const raw = (sql: Prisma.Sql) => this.prisma.$queryRaw<TheoThang[]>(sql);
    const [
      registrations,
      consultations,
      revenue,
      practice,
      exams,
      lessons,
      dat,
      registrationStatus,
      enrollmentStatus,
      datVerification,
    ] = await Promise.all([
      raw(Prisma.sql`SELECT ${thang('createdAt')} AS thang, NULL AS key, COUNT(*)::int AS value
        FROM registrations WHERE "createdAt" >= ${from} GROUP BY 1 ORDER BY 1`),
      raw(Prisma.sql`SELECT ${thang('createdAt')} AS thang, NULL AS key, COUNT(*)::int AS value
        FROM consultations WHERE "createdAt" >= ${from} GROUP BY 1 ORDER BY 1`),
      raw(Prisma.sql`SELECT ${thang('paidAt')} AS thang, channel::text AS key, SUM(amount)::bigint::float8 AS value
        FROM payments WHERE status = 'PAID' AND "paidAt" >= ${from} GROUP BY 1, 2 ORDER BY 1`),
      raw(Prisma.sql`SELECT ${thang('createdAt')} AS thang, attendance::text AS key, COUNT(*)::int AS value
        FROM practice_sessions WHERE "createdAt" >= ${from} GROUP BY 1, 2 ORDER BY 1`),
      raw(Prisma.sql`SELECT ${thang('submittedAt')} AS thang, CASE WHEN passed THEN 'PASSED' ELSE 'FAILED' END AS key,
        COUNT(*)::int AS value FROM exam_attempts WHERE "submittedAt" >= ${from} GROUP BY 1, 2 ORDER BY 1`),
      raw(Prisma.sql`SELECT ${thang('completedAt')} AS thang, NULL AS key, COUNT(*)::int AS value
        FROM student_lesson_progress WHERE "completedAt" >= ${from} GROUP BY 1 ORDER BY 1`),
      // BR08: tách phiên đồng bộ/file đã xác minh và phiên nhập tay
      raw(Prisma.sql`SELECT ${thang('startedAt')} AS thang,
        CASE WHEN source = 'MANUAL' THEN 'MANUAL' WHEN verification = 'VERIFIED' THEN 'VERIFIED' ELSE 'UNVERIFIED' END AS key,
        (SUM("distanceMeters") / 1000.0)::float8 AS value
        FROM dat_sessions WHERE verification <> 'REJECTED' AND "startedAt" >= ${from} GROUP BY 1, 2 ORDER BY 1`),
      this.prisma.registration.groupBy({ by: ['status'], _count: { _all: true } }),
      this.prisma.enrollment.groupBy({ by: ['status'], _count: { _all: true } }),
      this.prisma.datSession.groupBy({ by: ['source', 'verification'], _count: { _all: true } }),
    ]);
    return {
      from,
      admissions: {
        registrations,
        consultations,
        byStatus: registrationStatus.map((r) => ({ key: r.status, value: r._count._all })),
      },
      learning: {
        lessons,
        exams,
        enrollments: enrollmentStatus.map((r) => ({ key: r.status, value: r._count._all })),
      },
      practice,
      dat: { km: dat, sessions: datVerification.map((r) => ({ source: r.source, verification: r.verification, value: r._count._all })) },
      revenue,
    };
  }

  // Nhật ký thao tác: chỉ ADMIN, chỉ đọc (bảng chỉ ghi thêm)
  @VaiTro('ADMIN')
  @Get('admin/audit-logs')
  async nhatKy(@Query() q: LocNhatKy) {
    const where: Prisma.AuditLogWhereInput = {
      actorId: q.actorId,
      action: q.action,
      createdAt: { gte: q.from ? ngayVN(q.from) : undefined, lte: q.to ? ngayVN(q.to, true) : undefined },
    };
    const page = q.page ?? 1;
    const [rows, total] = await Promise.all([
      this.prisma.auditLog.findMany({
        where,
        orderBy: { id: 'desc' },
        skip: (page - 1) * CO_TRANG,
        take: CO_TRANG,
        include: { actor: { select: { name: true, email: true, role: true } } },
      }),
      this.prisma.auditLog.count({ where }),
    ]);
    return { rows, total, page, pageSize: CO_TRANG };
  }

  @VaiTro('ADMIN')
  @Get('admin/audit-logs/filters')
  async boLocNhatKy() {
    const [actions, actors] = await Promise.all([
      this.prisma.auditLog.groupBy({ by: ['action'], orderBy: { action: 'asc' } }),
      this.prisma.auditLog.groupBy({ by: ['actorId'], where: { actorId: { not: null } } }),
    ]);
    const users = await this.prisma.user.findMany({
      where: { id: { in: actors.map((a) => a.actorId!) } },
      orderBy: { name: 'asc' },
      select: { id: true, name: true, role: true },
    });
    return { actions: actions.map((a) => a.action), users };
  }
}
