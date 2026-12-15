import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  ForbiddenException,
  Get,
  HttpCode,
  Ip,
  NotFoundException,
  Param,
  ParseIntPipe,
  Post,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { IsInt, IsOptional, IsString, MaxLength } from 'class-validator';
import { ghiNhatKy } from '../nhat-ky.js';
import { type NguoiDangNhap, NguoiHienTai, VaiTro } from '../xac-thuc/xac-thuc.js';
import { KichHoatService } from '../xac-thuc/kich-hoat.js';
import { phamViGhiDanh } from '../ghi-danh/ghi-danh.controller.js';
import { truongDongLuotThi } from '../de-thi/de-thi.controller.js';
import { PrismaService } from '../prisma/prisma.service.js';

class PhanCongDto {
  @IsInt()
  enrollmentId!: number;

  @IsInt()
  teacherId!: number; // id của teacher_profiles

  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}

class KetThucDto {
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}

// Không có CCCD, ngày sinh, địa chỉ, SĐT: giáo viên không cần để dạy lý thuyết
const truongHocVien = {
  id: true,
  status: true,
  enrolledAt: true,
  student: { select: { user: { select: { name: true, email: true } } } },
  class: { select: { code: true, name: true, licenseClassCode: true } },
  registration: {
    select: { course: { select: { licenseClassCode: true, transmission: true } } },
  },
  assignments: {
    where: { endedAt: null },
    select: { startedAt: true },
  },
  progress: {
    where: { completedAt: { not: null } },
    select: { lessonId: true },
  },
  examAttempts: {
    where: { submittedAt: { not: null } },
    select: truongDongLuotThi,
    orderBy: { submittedAt: 'desc' },
  },
} as const;

type DongHocVien = Prisma.EnrollmentGetPayload<{ select: typeof truongHocVien }>;
type BaiHoc = { id: number; module: { id: number; title: string; licenseClassCode: string | null } };

// BR04: số bài đã bấm "Đã học xong" / số bài được giao (bài đã xuất bản của hạng mình hoặc dùng chung)
function tinhLyThuyet(row: DongHocVien, lessons: BaiHoc[]) {
  const code = row.registration.course.licenseClassCode;
  const done = new Set(row.progress.map((p) => p.lessonId));
  const modules = new Map<number, { id: number; title: string; done: number; total: number }>();
  for (const lesson of lessons) {
    if (lesson.module.licenseClassCode && lesson.module.licenseClassCode !== code) continue;
    const m = modules.get(lesson.module.id) ?? { id: lesson.module.id, title: lesson.module.title, done: 0, total: 0 };
    m.total++;
    if (done.has(lesson.id)) m.done++;
    modules.set(lesson.module.id, m);
  }
  const list = [...modules.values()];
  return {
    done: list.reduce((s, m) => s + m.done, 0),
    total: list.reduce((s, m) => s + m.total, 0),
    modules: list,
  };
}

function tomTat(row: DongHocVien, lessons: BaiHoc[]) {
  const { progress: _done, examAttempts, assignments, ...rest } = row;
  const { modules, ...lessonTotals } = tinhLyThuyet(row, lessons);
  return {
    ...rest,
    assignedSince: assignments[0]?.startedAt ?? null,
    theory: lessonTotals,
    modules,
    exams: {
      count: examAttempts.length,
      passed: examAttempts.filter((a) => a.passed).length,
      last: examAttempts[0] ?? null,
    },
    attempts: examAttempts,
  };
}

@Controller('api')
export class GiaoVienController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly kichHoat: KichHoatService,
  ) {}

  private baiHoc() {
    return this.prisma.lesson.findMany({
      where: { isPublished: true, module: { isPublished: true } },
      select: {
        id: true,
        module: { select: { id: true, title: true, licenseClassCode: true } },
      },
      orderBy: [{ module: { order: 'asc' } }, { order: 'asc' }],
    });
  }

  @VaiTro('ADMIN')
  @Get('admin/teachers')
  async giaoVien() {
    const rows = await this.prisma.teacherProfile.findMany({
      select: {
        id: true,
        user: { select: { id: true, name: true, email: true, isActive: true } },
        _count: { select: { assignments: { where: { endedAt: null } } } },
      },
      orderBy: { id: 'asc' },
    });
    return rows.map(({ _count, ...r }) => ({ ...r, activeStudents: _count.assignments }));
  }

  // shortcut: tối đa 500 ghi danh mới nhất; thêm phân trang và tìm kiếm khi nhiều học viên
  @VaiTro('ADMIN')
  @Get('admin/assignments')
  phanCong() {
    return this.prisma.enrollment.findMany({
      select: {
        id: true,
        status: true,
        student: { select: { user: { select: { name: true, email: true } } } },
        class: { select: { name: true } },
        registration: {
          select: { course: { select: { licenseClassCode: true, transmission: true } } },
        },
        assignments: {
          select: {
            id: true,
            startedAt: true,
            endedAt: true,
            reason: true,
            teacher: { select: { id: true, user: { select: { name: true } } } },
            assignedBy: { select: { name: true } },
          },
          orderBy: { startedAt: 'desc' },
        },
      },
      orderBy: { id: 'desc' },
      take: 500,
    });
  }

  // BR02, BR11: đổi giáo viên = đóng dòng đang hiệu lực rồi thêm dòng mới, giữ lịch sử
  @VaiTro('ADMIN')
  @Post('admin/assignments')
  async phan(
    @NguoiHienTai() actor: NguoiDangNhap,
    @Body() { enrollmentId, teacherId, reason }: PhanCongDto,
    @Ip() ip: string,
  ) {
    const [enrollment, teacher] = await Promise.all([
      this.prisma.enrollment.findUnique({
        where: { id: enrollmentId },
        select: { id: true },
      }),
      this.prisma.teacherProfile.findUnique({
        where: { id: teacherId },
        select: { user: { select: { role: true, isActive: true } } },
      }),
    ]);
    if (!enrollment) throw new NotFoundException('Không có ghi danh này');
    if (teacher?.user.role !== 'TEACHER' || !teacher.user.isActive)
      throw new BadRequestException('Giáo viên không tồn tại hoặc đã bị khóa');
    try {
      return await this.prisma.$transaction(async (tx) => {
        const current = await tx.teacherAssignment.findFirst({
          where: { enrollmentId, endedAt: null },
          select: { teacherId: true },
        });
        if (current?.teacherId === teacherId)
          throw new ConflictException('Học viên đang do giáo viên này phụ trách');
        const now = new Date();
        await tx.teacherAssignment.updateMany({
          where: { enrollmentId, endedAt: null },
          data: { endedAt: now },
        });
        const created = await tx.teacherAssignment.create({
          data: { enrollmentId, teacherId, assignedById: actor.id, startedAt: now, reason },
          select: { id: true },
        });
        await ghiNhatKy(tx, {
          actorId: actor.id,
          action: current ? 'CHANGE_TEACHER' : 'ASSIGN_TEACHER',
          entity: 'Enrollment',
          entityId: enrollmentId,
          ip,
          after: { teacherId, from: current?.teacherId ?? null },
        });
        return created;
      });
    } catch (error) {
      // Chỉ mục teacher_assignments_one_active chặn hai lần phân công cùng lúc
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002')
        throw new ConflictException('Vừa có người phân công học viên này, hãy tải lại');
      throw error;
    }
  }

  @VaiTro('ADMIN')
  @Post('admin/assignments/:enrollmentId/end')
  @HttpCode(204)
  async ketThuc(
    @NguoiHienTai() actor: NguoiDangNhap,
    @Param('enrollmentId', ParseIntPipe) enrollmentId: number,
    @Body() { reason }: KetThucDto,
    @Ip() ip: string,
  ) {
    await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.teacherAssignment.updateMany({
        where: { enrollmentId, endedAt: null },
        data: { endedAt: new Date(), ...(reason ? { reason } : {}) },
      });
      if (!count) throw new NotFoundException('Học viên chưa có giáo viên phụ trách');
      await ghiNhatKy(tx, {
        actorId: actor.id,
        action: 'END_TEACHER_ASSIGNMENT',
        entity: 'Enrollment',
        entityId: enrollmentId,
        ip,
      });
    });
  }

  // Giáo viên: chỉ học viên đang được phân công (phamViGhiDanh lọc ngay trong truy vấn)
  @VaiTro('TEACHER')
  @Get('teacher/students')
  async hocVien(@NguoiHienTai() user: NguoiDangNhap) {
    const [rows, lessons] = await Promise.all([
      this.prisma.enrollment.findMany({
        where: phamViGhiDanh(user),
        select: truongHocVien,
        orderBy: { id: 'desc' },
      }),
      this.baiHoc(),
    ]);
    // Học viên chưa đóng đủ đợt 1 chưa tính là học viên chính thức: không hiện trong danh sách dạy
    const duoc = await this.kichHoat.ghiDanh(rows.map((r) => r.id));
    return rows
      .filter((row) => duoc.has(row.id))
      .map((row) => {
        const { attempts: _, ...rest } = tomTat(row, lessons);
        return rest;
      });
  }

  @VaiTro('TEACHER')
  @Get('teacher/students/:id')
  async chiTietHocVien(
    @NguoiHienTai() user: NguoiDangNhap,
    @Param('id', ParseIntPipe) id: number,
  ) {
    const [row, lessons] = await Promise.all([
      this.prisma.enrollment.findFirst({
        where: { AND: [{ id }, phamViGhiDanh(user)] },
        select: truongHocVien,
      }),
      this.baiHoc(),
    ]);
    // Không phân biệt "không có" với "không được giao" để không dò được ID
    if (!row || !(await this.kichHoat.ghiDanh([row.id])).has(row.id)) throw new ForbiddenException();
    return tomTat(row, lessons);
  }
}
