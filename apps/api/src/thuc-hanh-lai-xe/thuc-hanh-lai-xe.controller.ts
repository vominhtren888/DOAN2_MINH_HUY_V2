import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  ForbiddenException,
  Get,
  Ip,
  NotFoundException,
  Param,
  ParseIntPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { Attendance, Prisma, SkillResult } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsDate,
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { ghiNhatKy } from '../nhat-ky.js';
import { KichHoatService } from '../xac-thuc/kich-hoat.js';
import { type NguoiDangNhap, NguoiHienTai, VaiTro } from '../xac-thuc/xac-thuc.js';
import { phamViGhiDanh } from '../ghi-danh/ghi-danh.controller.js';
import { PrismaService } from '../prisma/prisma.service.js';

class TaoLichDto {
  @IsInt()
  enrollmentId!: number;

  @IsOptional()
  @IsInt()
  vehicleId?: number;

  @Type(() => Date)
  @IsDate()
  startsAt!: Date;

  @Type(() => Date)
  @IsDate()
  endsAt!: Date;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  content?: string;
}

class SuaLichDto {
  @IsOptional()
  @IsInt()
  vehicleId?: number;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  startsAt?: Date;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  endsAt?: Date;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  content?: string;

  // Chỉ cho hủy; mở lại lịch đã hủy thì tạo lịch mới
  @IsOptional()
  @IsIn(['CANCELLED'])
  status?: 'CANCELLED';
}

class DanhGiaDto {
  @IsString()
  @MaxLength(100)
  skill!: string;

  @IsEnum(SkillResult)
  result!: SkillResult;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  comment?: string;
}

class BuoiHocDto {
  @IsEnum(Attendance)
  attendance!: Attendance;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  startedAt?: Date;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  endedAt?: Date;

  @IsOptional()
  @IsInt()
  vehicleId?: number; // xe thực dùng

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  content?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  comment?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(30)
  @ValidateNested({ each: true })
  @Type(() => DanhGiaDto)
  evaluations?: DanhGiaDto[];
}

const truongBuoiHoc = {
  id: true,
  attendance: true,
  startedAt: true,
  endedAt: true,
  content: true,
  comment: true,
  visibleToStudent: true,
  vehicle: { select: { id: true, plate: true } },
  recordedBy: { select: { name: true } },
  createdAt: true,
  evaluations: { select: { skill: true, result: true, comment: true } },
} as const;

// Không có CCCD, ngày sinh, SĐT
const truongLichHoc = {
  id: true,
  startsAt: true,
  endsAt: true,
  content: true,
  status: true,
  confirmedAt: true,
  enrollment: {
    select: { id: true, student: { select: { user: { select: { name: true } } } } },
  },
  teacher: { select: { id: true, user: { select: { name: true } } } },
  vehicle: { select: { id: true, plate: true } },
  session: { select: truongBuoiHoc },
} as const;

type GiaoDich = Prisma.TransactionClient;
type KhungGio = {
  enrollmentId: number;
  teacherId: number;
  vehicleId: number | null;
  startsAt: Date;
  endsAt: Date;
};

// Chặn trùng giờ cùng giáo viên, cùng xe, cùng học viên. Chạy trong transaction Serializable;
// ràng buộc EXCLUDE trong database (migration training_constraints) chặn lần cuối.
export async function damBaoTrong(tx: GiaoDich, slot: KhungGio, excludeId?: number) {
  if (slot.endsAt <= slot.startsAt)
    throw new BadRequestException('Giờ kết thúc phải sau giờ bắt đầu');
  const hit = await tx.practiceSchedule.findFirst({
    where: {
      id: excludeId ? { not: excludeId } : undefined,
      status: { not: 'CANCELLED' },
      startsAt: { lt: slot.endsAt },
      endsAt: { gt: slot.startsAt },
      OR: [
        { teacherId: slot.teacherId },
        ...(slot.vehicleId ? [{ vehicleId: slot.vehicleId }] : []),
        { enrollmentId: slot.enrollmentId },
      ],
    },
    select: { id: true, teacherId: true, vehicleId: true },
  });
  if (!hit) {
    const theory = await tx.theorySchedule.findFirst({
      where: {
        status: { not: 'CANCELLED' },
        startsAt: { lt: slot.endsAt },
        endsAt: { gt: slot.startsAt },
        OR: [
          { teacherId: slot.teacherId },
          { class: { enrollments: { some: { id: slot.enrollmentId } } } },
        ],
      },
      select: { id: true, teacherId: true },
    });
    if (!theory) return;
    const who = theory.teacherId === slot.teacherId ? 'Giáo viên' : 'Lớp của học viên';
    throw new ConflictException(`${who} đã có buổi lý thuyết #${theory.id} trùng khung giờ`);
  }
  if (hit.teacherId === slot.teacherId)
    throw new ConflictException(`Giáo viên đã có lịch #${hit.id} trùng khung giờ`);
  if (slot.vehicleId && hit.vehicleId === slot.vehicleId)
    throw new ConflictException(`Xe đã có lịch #${hit.id} trùng khung giờ`);
  throw new ConflictException(`Học viên đã có lịch #${hit.id} trùng khung giờ`);
}

export async function damBaoXe(
  tx: GiaoDich,
  vehicleId: number,
  course: { licenseClassCode: string; transmission: string },
) {
  const v = await tx.vehicle.findUnique({
    where: { id: vehicleId },
    select: { isActive: true, licenseClassCode: true, transmission: true },
  });
  if (!v?.isActive) throw new BadRequestException('Xe không tồn tại hoặc đã ngừng sử dụng');
  if (v.licenseClassCode !== course.licenseClassCode || v.transmission !== course.transmission)
    throw new BadRequestException('Xe không đúng hạng hoặc loại số của học viên');
}

export function doiLoi(error: unknown): never {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === 'P2034') throw new ConflictException('Lịch vừa thay đổi, hãy thử lại');
    if (error.code === 'P2002') throw new ConflictException('Buổi này đã được ghi nhận');
    if (error.code === 'P2003') throw new BadRequestException('Xe hoặc dữ liệu liên quan không tồn tại');
  }
  // 23P01: vi phạm ràng buộc EXCLUDE chống trùng giờ
  if (error instanceof Error && /23P01|exclusion constraint/.test(error.message))
    throw new ConflictException('Trùng khung giờ với lịch khác');
  throw error;
}

export const mucCoLap = { isolationLevel: Prisma.TransactionIsolationLevel.Serializable };

// Lịch bận/nghỉ phép giáo viên tự báo: chỉ cảnh báo, không chặn (Admin quyết định)
export const giaoVienBan = (tx: GiaoDich, teacherId: number, startsAt: Date, endsAt: Date) =>
  tx.teacherAvailability.findMany({
    where: { teacherId, type: { in: ['BUSY', 'LEAVE'] }, startsAt: { lt: endsAt }, endsAt: { gt: startsAt } },
    select: { id: true, type: true, startsAt: true, endsAt: true, note: true },
    orderBy: { startsAt: 'asc' },
  });

@Controller('api')
export class ThucHanhLaiXeController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly kichHoat: KichHoatService,
  ) {}

  // shortcut: 500 lịch mới nhất; thêm lọc theo ngày khi nhiều lịch
  @VaiTro('ADMIN')
  @Get('admin/practice/schedules')
  tatCa() {
    return this.prisma.practiceSchedule.findMany({
      select: truongLichHoc,
      orderBy: { startsAt: 'desc' },
      take: 500,
    });
  }

  // Giáo viên của lịch là giáo viên đang phụ trách học viên, để giáo viên đó xác nhận được
  @VaiTro('ADMIN')
  @Post('admin/practice/schedules')
  async tao(
    @NguoiHienTai() actor: NguoiDangNhap,
    @Body() dto: TaoLichDto,
    @Ip() ip: string,
  ) {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const enrollment = await tx.enrollment.findUnique({
          where: { id: dto.enrollmentId },
          select: {
            status: true,
            registration: {
              select: { course: { select: { licenseClassCode: true, transmission: true } } },
            },
          },
        });
        if (!enrollment) throw new NotFoundException('Không có ghi danh này');
        if (enrollment.status !== 'STUDYING')
          throw new BadRequestException('Học viên không còn ở trạng thái đang học');
        const assignment = await tx.teacherAssignment.findFirst({
          where: { enrollmentId: dto.enrollmentId, endedAt: null },
          select: { teacherId: true },
        });
        if (!assignment) throw new BadRequestException('Học viên chưa có giáo viên phụ trách');
        if (!(await this.kichHoat.ghiDanh([dto.enrollmentId], tx)).size)
          throw new BadRequestException('Học viên chưa đóng đủ học phí đợt 1, chưa xếp lịch thực hành được');
        if (dto.vehicleId) await damBaoXe(tx, dto.vehicleId, enrollment.registration.course);
        const slot = {
          enrollmentId: dto.enrollmentId,
          teacherId: assignment.teacherId,
          vehicleId: dto.vehicleId ?? null,
          startsAt: dto.startsAt,
          endsAt: dto.endsAt,
        };
        await damBaoTrong(tx, slot);
        const row = await tx.practiceSchedule.create({
          data: { ...slot, content: dto.content, createdById: actor.id },
          select: truongLichHoc,
        });
        const teacherBusyWarnings = await giaoVienBan(tx, slot.teacherId, slot.startsAt, slot.endsAt);
        await ghiNhatKy(tx, {
          actorId: actor.id,
          action: 'CREATE_PRACTICE_SCHEDULE',
          entity: 'PracticeSchedule',
          entityId: row.id,
          ip,
          after: { ...slot, startsAt: slot.startsAt.toISOString(), endsAt: slot.endsAt.toISOString() },
        });
        return { ...row, teacherBusyWarnings };
      }, mucCoLap);
    } catch (error) {
      doiLoi(error);
    }
  }

  // Đổi giờ hoặc xe thì lịch về SCHEDULED, giáo viên phải xác nhận lại
  @VaiTro('ADMIN')
  @Patch('admin/practice/schedules/:id')
  async capNhat(
    @NguoiHienTai() actor: NguoiDangNhap,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: SuaLichDto,
    @Ip() ip: string,
  ) {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const current = await tx.practiceSchedule.findUnique({
          where: { id },
          select: {
            enrollmentId: true,
            teacherId: true,
            vehicleId: true,
            startsAt: true,
            endsAt: true,
            status: true,
            session: { select: { id: true } },
            enrollment: {
              select: {
                registration: {
                  select: { course: { select: { licenseClassCode: true, transmission: true } } },
                },
              },
            },
          },
        });
        if (!current) throw new NotFoundException('Không có lịch này');
        if (current.status === 'CANCELLED') throw new ConflictException('Lịch đã hủy');
        if (current.session) throw new ConflictException('Lịch đã ghi nhận buổi học, không sửa được');
        const moved =
          dto.vehicleId !== undefined || dto.startsAt !== undefined || dto.endsAt !== undefined;
        if (dto.status !== 'CANCELLED' && moved) {
          if (dto.vehicleId)
            await damBaoXe(tx, dto.vehicleId, current.enrollment.registration.course);
          await damBaoTrong(
            tx,
            {
              enrollmentId: current.enrollmentId,
              teacherId: current.teacherId,
              vehicleId: dto.vehicleId ?? current.vehicleId,
              startsAt: dto.startsAt ?? current.startsAt,
              endsAt: dto.endsAt ?? current.endsAt,
            },
            id,
          );
        }
        const row = await tx.practiceSchedule.update({
          where: { id },
          data: Object.assign(
            {},
            dto,
            moved && dto.status !== 'CANCELLED' ? { status: 'SCHEDULED' as const, confirmedAt: null } : {},
          ),
          select: truongLichHoc,
        });
        await ghiNhatKy(tx, {
          actorId: actor.id,
          action: dto.status === 'CANCELLED' ? 'CANCEL_PRACTICE_SCHEDULE' : 'UPDATE_PRACTICE_SCHEDULE',
          entity: 'PracticeSchedule',
          entityId: id,
          ip,
          after: JSON.parse(JSON.stringify(dto)),
        });
        return row;
      }, mucCoLap);
    } catch (error) {
      doiLoi(error);
    }
  }

  // Giáo viên: lịch của mình, với học viên mình đang phụ trách
  private phamViGiaoVien(user: NguoiDangNhap): Prisma.PracticeScheduleWhereInput {
    return { teacher: { userId: user.id }, enrollment: phamViGhiDanh(user) };
  }

  // shortcut: 500 lịch mới nhất; thêm lọc theo ngày khi nhiều lịch
  @VaiTro('TEACHER')
  @Get('teacher/practice/schedules')
  lichGiaoVien(@NguoiHienTai() user: NguoiDangNhap) {
    return this.prisma.practiceSchedule.findMany({
      where: this.phamViGiaoVien(user),
      select: truongLichHoc,
      orderBy: { startsAt: 'desc' },
      take: 500,
    });
  }

  // Không phân biệt "không có" với "không được giao" để không dò được ID
  private async lichCuaToi(user: NguoiDangNhap, id: number) {
    const row = await this.prisma.practiceSchedule.findFirst({
      where: { AND: [{ id }, this.phamViGiaoVien(user)] },
      select: { id: true, status: true, enrollmentId: true },
    });
    if (!row) throw new ForbiddenException();
    return row;
  }

  @VaiTro('TEACHER')
  @Post('teacher/practice/schedules/:id/confirm')
  async xacNhan(
    @NguoiHienTai() user: NguoiDangNhap,
    @Param('id', ParseIntPipe) id: number,
    @Ip() ip: string,
  ) {
    await this.lichCuaToi(user, id);
    return this.prisma.$transaction(async (tx) => {
      const { count } = await tx.practiceSchedule.updateMany({
        where: { id, status: 'SCHEDULED' },
        data: { status: 'CONFIRMED', confirmedAt: new Date() },
      });
      if (!count) throw new ConflictException('Lịch đã xác nhận hoặc đã hủy');
      await ghiNhatKy(tx, {
        actorId: user.id,
        action: 'CONFIRM_PRACTICE_SCHEDULE',
        entity: 'PracticeSchedule',
        entityId: id,
        ip,
      });
      return { id, status: 'CONFIRMED' };
    });
  }

  // Ghi nhận tay: nguồn MANUAL, người tạo = recordedById (schema chưa có cột nguồn, nguồn ghi ở audit_logs)
  @VaiTro('TEACHER')
  @Post('teacher/practice/schedules/:id/session')
  async ghiNhan(
    @NguoiHienTai() user: NguoiDangNhap,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: BuoiHocDto,
    @Ip() ip: string,
  ) {
    const schedule = await this.lichCuaToi(user, id);
    if (schedule.status !== 'CONFIRMED')
      throw new ConflictException('Phải xác nhận lịch trước khi ghi nhận buổi học');
    if (dto.attendance === 'PRESENT' && (!dto.startedAt || !dto.endedAt))
      throw new BadRequestException('Có mặt thì phải nhập giờ bắt đầu và kết thúc');
    if (dto.startedAt && dto.endedAt && dto.endedAt <= dto.startedAt)
      throw new BadRequestException('Giờ kết thúc phải sau giờ bắt đầu');
    const skills = dto.evaluations?.map((e) => e.skill) ?? [];
    if (new Set(skills).size !== skills.length)
      throw new BadRequestException('Mỗi kỹ năng chỉ nhận xét một lần');
    const { evaluations, ...data } = dto;
    try {
      return await this.prisma.$transaction(async (tx) => {
        const row = await tx.practiceSession.create({
          data: {
            ...data,
            scheduleId: id,
            recordedById: user.id,
            evaluations: evaluations?.length ? { create: evaluations } : undefined,
          },
          select: truongBuoiHoc,
        });
        await ghiNhatKy(tx, {
          actorId: user.id,
          action: 'RECORD_PRACTICE_SESSION',
          entity: 'PracticeSession',
          entityId: row.id,
          ip,
          after: {
            source: 'MANUAL',
            scheduleId: id,
            enrollmentId: schedule.enrollmentId,
            attendance: dto.attendance,
            minutes:
              dto.startedAt && dto.endedAt
                ? Math.round((+dto.endedAt - +dto.startedAt) / 60000)
                : null,
          },
        });
        return { ...row, source: 'MANUAL' };
      });
    } catch (error) {
      doiLoi(error);
    }
  }

  // Học viên: chỉ lịch và buổi học của mình; nhận xét ẩn thì bỏ nhận xét và đánh giá
  @VaiTro('STUDENT')
  @Get('student/practice')
  async cuaToi(@NguoiHienTai() user: NguoiDangNhap) {
    const rows = await this.prisma.practiceSchedule.findMany({
      where: { enrollment: phamViGhiDanh(user) },
      select: truongLichHoc,
      orderBy: { startsAt: 'desc' },
    });
    return rows.map(({ session, ...row }) => ({
      ...row,
      session:
        session && !session.visibleToStudent
          ? { ...session, comment: null, evaluations: [] }
          : session,
    }));
  }
}
