import {
  Controller,
  ForbiddenException,
  Get,
  NotFoundException,
  Param,
  ParseIntPipe,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { type NguoiDangNhap, NguoiHienTai, VaiTro } from '../xac-thuc/xac-thuc.js';
import { phamViGhiDanh } from '../ghi-danh/ghi-danh.controller.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { tienDoDat } from './logic-dat.js';

const truongChon = {
  id: true,
  status: true,
  student: { select: { user: { select: { name: true } } } },
  registration: { select: { course: { select: { licenseClassCode: true, transmission: true } } } },
  datSessions: {
    orderBy: { startedAt: 'desc' },
    select: {
      id: true,
      source: true, // API, FILE hoặc MANUAL: giao diện phải ghi rõ, MANUAL không phải dữ liệu DAT chính thức
      verification: true,
      startedAt: true,
      endedAt: true,
      distanceMeters: true,
      durationSeconds: true,
      nightSeconds: true,
      vehicle: { select: { plate: true } },
    },
  },
} as const;

type Dong = Prisma.EnrollmentGetPayload<{ select: typeof truongChon }>;

// STUDENT: chỉ của mình. TEACHER: học viên đang được phân công. ADMIN: toàn trung tâm (báo cáo).
@VaiTro('ADMIN', 'TEACHER', 'STUDENT')
@Controller('api/dat/progress')
export class DatController {
  constructor(private readonly prisma: PrismaService) {}

  // shortcut: đọc mọi phiên rồi cộng trong code; khi số phiên lớn thì chuyển sang groupBy theo nguồn/xác minh
  @Get()
  async danhSach(@NguoiHienTai() user: NguoiDangNhap) {
    const [rows, progress] = await Promise.all([
      this.prisma.enrollment.findMany({ where: phamViGhiDanh(user), orderBy: { id: 'desc' }, select: truongChon }),
      this.tinhToan(),
    ]);
    return rows.map(({ datSessions, ...row }) => ({ ...row, dat: progress(row, datSessions) }));
  }

  @Get(':enrollmentId')
  async mot(@NguoiHienTai() user: NguoiDangNhap, @Param('enrollmentId', ParseIntPipe) id: number) {
    const [row, progress] = await Promise.all([
      this.prisma.enrollment.findFirst({ where: { AND: [{ id }, phamViGhiDanh(user)] }, select: truongChon }),
      this.tinhToan(),
    ]);
    // Người không phải Admin luôn nhận 403, để không dò được ID nào tồn tại
    if (!row) throw user.role === 'ADMIN' ? new NotFoundException() : new ForbiddenException();
    return { ...row, dat: progress(row, row.datSessions) };
  }

  // BR08: mốc lấy từ bảng dat_requirements theo hạng + hộp số
  private async tinhToan() {
    const requirements = await this.prisma.datRequirement.findMany();
    return (row: Omit<Dong, 'datSessions'>, sessions: Dong['datSessions']) => {
      const { licenseClassCode, transmission } = row.registration.course;
      const req = requirements.find(
        (r) => r.licenseClassCode === licenseClassCode && r.transmission === transmission,
      );
      return tienDoDat(sessions, req ?? null);
    };
  }
}
