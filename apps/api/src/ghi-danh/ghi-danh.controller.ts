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
import { PrismaService } from '../prisma/prisma.service.js';

// Quyền theo từng bản ghi: lọc ngay trong truy vấn. Không có CCCD, ngày sinh.
export function phamViGhiDanh(user: NguoiDangNhap): Prisma.EnrollmentWhereInput {
  if (user.role === 'ADMIN') return {};
  if (user.role === 'TEACHER')
    return {
      assignments: { some: { endedAt: null, teacher: { userId: user.id } } },
    };
  if (user.role === 'STUDENT') return { student: { userId: user.id } };
  throw new ForbiddenException();
}

const truongChon = {
  id: true,
  status: true,
  student: { select: { user: { select: { name: true } } } },
  class: { select: { code: true, name: true } },
  registration: {
    select: {
      course: { select: { licenseClassCode: true, transmission: true } },
    },
  },
} as const;

@VaiTro('ADMIN', 'TEACHER', 'STUDENT')
@Controller('api/enrollments')
export class GhiDanhController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  danhSach(@NguoiHienTai() user: NguoiDangNhap) {
    return this.prisma.enrollment.findMany({
      where: phamViGhiDanh(user),
      orderBy: { id: 'desc' },
      select: truongChon,
    });
  }

  @Get(':id')
  async mot(
    @NguoiHienTai() user: NguoiDangNhap,
    @Param('id', ParseIntPipe) id: number,
  ) {
    const found = await this.prisma.enrollment.findFirst({
      where: { AND: [{ id }, phamViGhiDanh(user)] },
      select: truongChon,
    });
    if (found) return found;
    // Người không phải Admin luôn nhận 403, để không dò được ID nào tồn tại
    throw user.role === 'ADMIN'
      ? new NotFoundException()
      : new ForbiddenException();
  }
}
