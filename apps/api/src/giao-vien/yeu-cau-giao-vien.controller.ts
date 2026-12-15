import {
  Body,
  ConflictException,
  Controller,
  ForbiddenException,
  Get,
  HttpCode,
  Ip,
  Param,
  ParseIntPipe,
  Post,
} from '@nestjs/common';
import { IsBoolean, IsIn, IsInt, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { ghiNhatKy } from '../nhat-ky.js';
import { type NguoiDangNhap, NguoiHienTai, VaiTro } from '../xac-thuc/xac-thuc.js';
import { phamViGhiDanh } from '../ghi-danh/ghi-danh.controller.js';
import { PrismaService } from '../prisma/prisma.service.js';

class TaoYeuCauDto {
  @IsInt()
  enrollmentId!: number;

  @IsIn(['CHANGE_ASSIGNMENT', 'DATA_CORRECTION'])
  type!: 'CHANGE_ASSIGNMENT' | 'DATA_CORRECTION';

  @IsString()
  @MinLength(10, { message: 'Hãy mô tả yêu cầu ít nhất 10 ký tự' })
  @MaxLength(1000)
  content!: string;
}

class DuyetDto {
  @IsBoolean()
  approve!: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}

const truongChon = {
  id: true,
  type: true,
  status: true,
  content: true,
  createdAt: true,
  reviewedAt: true,
  reviewNote: true,
  enrollment: {
    select: {
      id: true,
      student: { select: { user: { select: { name: true } } } },
      registration: { select: { course: { select: { licenseClassCode: true } } } },
    },
  },
  requestedBy: { select: { name: true } },
  reviewedBy: { select: { name: true } },
} as const;

// TE10: giáo viên chỉ gửi và xem yêu cầu của mình. Duyệt không tự đổi phân công hay dữ liệu.
@Controller('api')
export class YeuCauGiaoVienController {
  constructor(private readonly prisma: PrismaService) {}

  @VaiTro('TEACHER')
  @Get('teacher/requests')
  cuaToi(@NguoiHienTai() user: NguoiDangNhap) {
    return this.prisma.teacherRequest.findMany({
      where: { requestedById: user.id },
      select: truongChon,
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
  }

  @VaiTro('TEACHER')
  @Post('teacher/requests')
  async tao(
    @NguoiHienTai() user: NguoiDangNhap,
    @Body() { enrollmentId, type, content }: TaoYeuCauDto,
    @Ip() ip: string,
  ) {
    // Chỉ học viên đang được phân công; không phân biệt "không có" với "không được giao"
    const own = await this.prisma.enrollment.findFirst({
      where: { AND: [{ id: enrollmentId }, phamViGhiDanh(user)] },
      select: { id: true },
    });
    if (!own) throw new ForbiddenException();
    return this.prisma.$transaction(async (tx) => {
      const created = await tx.teacherRequest.create({
        data: { enrollmentId, type, content: content.trim(), requestedById: user.id },
        select: { id: true },
      });
      await ghiNhatKy(tx, {
        actorId: user.id,
        action: 'TEACHER_REQUEST',
        entity: 'TeacherRequest',
        entityId: created.id,
        ip,
        after: { enrollmentId, type },
      });
      return created;
    });
  }

  @VaiTro('ADMIN')
  @Get('admin/teacher-requests')
  tatCa() {
    return this.prisma.teacherRequest.findMany({
      select: truongChon,
      orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
      take: 500,
    });
  }

  @VaiTro('ADMIN')
  @Post('admin/teacher-requests/:id/review')
  @HttpCode(204)
  async duyet(
    @NguoiHienTai() actor: NguoiDangNhap,
    @Param('id', ParseIntPipe) id: number,
    @Body() { approve, note }: DuyetDto,
    @Ip() ip: string,
  ) {
    await this.prisma.$transaction(async (tx) => {
      // Điều kiện status PENDING chặn hai Admin duyệt cùng lúc
      const { count } = await tx.teacherRequest.updateMany({
        where: { id, status: 'PENDING' },
        data: {
          status: approve ? 'APPROVED' : 'REJECTED',
          reviewedById: actor.id,
          reviewedAt: new Date(),
          reviewNote: note?.trim() || null,
        },
      });
      if (!count) throw new ConflictException('Yêu cầu không còn ở trạng thái chờ duyệt');
      await ghiNhatKy(tx, {
        actorId: actor.id,
        action: approve ? 'APPROVE_TEACHER_REQUEST' : 'REJECT_TEACHER_REQUEST',
        entity: 'TeacherRequest',
        entityId: id,
        ip,
      });
    });
  }
}
