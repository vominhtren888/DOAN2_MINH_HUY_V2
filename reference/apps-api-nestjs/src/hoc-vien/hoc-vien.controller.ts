import {
  Controller,
  ForbiddenException,
  Get,
  HttpCode,
  NotFoundException,
  Param,
  ParseIntPipe,
  Post,
  Query,
  Body,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsInt, IsOptional } from 'class-validator';
import { type NguoiDangNhap, NguoiHienTai, VaiTro } from '../xac-thuc/xac-thuc.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { danhMucBaiHoc } from './danh-muc-bai-hoc.js';

class LocGhiDanh {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  enrollmentId?: number;
}

class HoanThanhDto {
  @IsInt()
  enrollmentId!: number;
}

// Chương dùng chung (licenseClassCode null) hoặc đúng hạng; chỉ nội dung đã công bố
// Tử số tiến độ: bỏ bài đã tắt, khớp mẫu số locBaiHoc
export const DA_HOC_XONG = {
  completedAt: { not: null },
  lesson: { isPublished: true, module: { isPublished: true } },
};

export const locBaiHoc = (code: string): Prisma.LessonWhereInput => ({
  isPublished: true,
  module: {
    isPublished: true,
    OR: [{ licenseClassCode: null }, { licenseClassCode: code }],
  },
});

// Cổng học viên: mọi truy vấn lọc theo userId của người đăng nhập
@VaiTro('STUDENT')
@Controller('api/student')
export class HocVienController {
  constructor(private readonly prisma: PrismaService) {}

  private cuaToi(user: NguoiDangNhap): Prisma.EnrollmentWhereInput {
    return { student: { userId: user.id } };
  }

  // Tổng quan từng khóa: lớp, giáo viên hiện tại, lịch gần nhất, tiến độ lý thuyết và thực hành
  @Get('overview')
  async tongQuan(@NguoiHienTai() user: NguoiDangNhap) {
    const rows = await this.prisma.enrollment.findMany({
      relationLoadStrategy: 'join',
      where: this.cuaToi(user),
      orderBy: { id: 'desc' },
      select: {
        id: true,
        status: true,
        enrolledAt: true,
        class: { select: { code: true, name: true, startDate: true, endDate: true } },
        registration: {
          select: { course: { select: { licenseClassCode: true, transmission: true } } },
        },
        assignments: {
          where: { endedAt: null },
          take: 1,
          select: { teacher: { select: { user: { select: { name: true } } } } },
        },
        schedules: {
          where: { status: { not: 'CANCELLED' }, endsAt: { gte: new Date() } },
          orderBy: { startsAt: 'asc' },
          take: 1,
          select: {
            id: true,
            startsAt: true,
            endsAt: true,
            content: true,
            status: true,
            teacher: { select: { user: { select: { name: true } } } },
            vehicle: { select: { plate: true } },
          },
        },
        progress: { where: DA_HOC_XONG, select: { lessonId: true } },
      },
    });
    const codes = [...new Set(rows.map((r) => r.registration.course.licenseClassCode))];
    const [catalogs, sessions] = await Promise.all([
      Promise.all(codes.map((c) => danhMucBaiHoc(this.prisma, c))),
      this.prisma.practiceSession.findMany({
        where: {
          schedule: { enrollmentId: { in: rows.map((r) => r.id) } },
          attendance: 'PRESENT',
        },
        select: { startedAt: true, endedAt: true, schedule: { select: { enrollmentId: true } } },
      }),
    ]);
    const tongBai = new Map(
      codes.map((c, i) => [c, catalogs[i].reduce((sum, m) => sum + m.lessons.length, 0)]),
    );
    return rows.map(({ assignments, schedules, progress, ...row }) => {
      const mine = sessions.filter((s) => s.schedule.enrollmentId === row.id);
      const minutes = mine.reduce(
        (sum, s) =>
          s.startedAt && s.endedAt
            ? sum + Math.round((+s.endedAt - +s.startedAt) / 60000)
            : sum,
        0,
      );
      return {
        ...row,
        teacher: assignments[0]?.teacher.user.name ?? null,
        nextSchedule: schedules[0] ?? null,
        theory: {
          done: progress.length,
          total: tongBai.get(row.registration.course.licenseClassCode) ?? 0,
        },
        practice: { sessions: mine.length, minutes },
      };
    });
  }

  // Chương và bài học theo từng ghi danh của học viên, kèm trạng thái hoàn thành
  @Get('theory')
  async lyThuyet(@NguoiHienTai() user: NguoiDangNhap) {
    const enrollments = await this.prisma.enrollment.findMany({
      relationLoadStrategy: 'join',
      where: this.cuaToi(user),
      orderBy: { id: 'desc' },
      select: {
        id: true,
        registration: { select: { course: { select: { licenseClassCode: true } } } },
        progress: { where: { completedAt: { not: null } }, select: { lessonId: true } },
      },
    });
    return Promise.all(
      enrollments.map(async (e) => {
        const code = e.registration.course.licenseClassCode;
        const done = new Set(e.progress.map((p) => p.lessonId));
        const modules = await danhMucBaiHoc(this.prisma, code);
        return {
          enrollmentId: e.id,
          licenseClassCode: code,
          modules: modules.map((m) => ({
            ...m,
            lessons: m.lessons.map((l) => ({ ...l, done: done.has(l.id) })),
          })),
        };
      }),
    );
  }

  @Get('lessons/:id')
  async baiHoc(
    @NguoiHienTai() user: NguoiDangNhap,
    @Param('id', ParseIntPipe) id: number,
    @Query() { enrollmentId }: LocGhiDanh,
  ) {
    const lesson = await this.prisma.lesson.findFirst({
      where: { id, isPublished: true, module: { isPublished: true } },
      select: {
        id: true,
        title: true,
        content: true,
        module: { select: { id: true, title: true, licenseClassCode: true } },
        resources: {
          orderBy: [{ order: 'asc' }, { id: 'asc' }],
          select: { id: true, title: true, type: true, url: true },
        },
      },
    });
    if (!lesson) throw new NotFoundException();
    const enrollment = await this.ghiDanhCua(user, lesson.module.licenseClassCode, enrollmentId);
    const progress = await this.prisma.studentLessonProgress.findUnique({
      where: { enrollmentId_lessonId: { enrollmentId: enrollment, lessonId: id } },
      select: { completedAt: true },
    });
    return { ...lesson, enrollmentId: enrollment, completedAt: progress?.completedAt ?? null };
  }

  // BR14: học viên tự bấm "Đã học xong"; mở bài không tính (BR04)
  @Post('lessons/:id/complete')
  @HttpCode(200)
  async hoanThanh(
    @NguoiHienTai() user: NguoiDangNhap,
    @Param('id', ParseIntPipe) id: number,
    @Body() { enrollmentId }: HoanThanhDto,
  ) {
    const lesson = await this.prisma.lesson.findFirst({
      where: { id, isPublished: true, module: { isPublished: true } },
      select: { module: { select: { licenseClassCode: true } } },
    });
    if (!lesson) throw new NotFoundException();
    const enrollment = await this.ghiDanhCua(user, lesson.module.licenseClassCode, enrollmentId);
    const key = { enrollmentId_lessonId: { enrollmentId: enrollment, lessonId: id } };
    const existing = await this.prisma.studentLessonProgress.findUnique({ where: key });
    if (existing?.completedAt) return { completedAt: existing.completedAt };
    const completedAt = new Date();
    await this.prisma.studentLessonProgress.upsert({
      where: key,
      create: { enrollmentId: enrollment, lessonId: id, completedAt },
      update: { completedAt },
    });
    return { completedAt };
  }

  // Ghi danh của chính học viên và đúng hạng của chương; sai thì 403, không lộ ID
  private async ghiDanhCua(user: NguoiDangNhap, moduleClass: string | null, enrollmentId?: number) {
    const found = await this.prisma.enrollment.findFirst({
      where: {
        ...this.cuaToi(user),
        ...(enrollmentId ? { id: enrollmentId } : {}),
        ...(moduleClass ? { registration: { course: { licenseClassCode: moduleClass } } } : {}),
      },
      orderBy: { id: 'desc' },
      select: { id: true },
    });
    if (!found) throw new ForbiddenException();
    return found.id;
  }
}
