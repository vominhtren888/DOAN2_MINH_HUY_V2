import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Get,
  Ip,
  NotFoundException,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsDate, IsIn, IsInt, IsOptional, IsString, IsUrl, MaxLength } from 'class-validator';
import { ghiNhatKy } from '../nhat-ky.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { doiLoi, giaoVienBan, mucCoLap } from '../thuc-hanh-lai-xe/thuc-hanh-lai-xe.controller.js';
import { type NguoiDangNhap, NguoiHienTai, VaiTro } from '../xac-thuc/xac-thuc.js';

// Tách phần chung: class-validator cộng dồn decorator của lớp cha, nên không cho TaoBuoiDto kế thừa @IsOptional
class NoiDungBuoiDto {
  // null = bỏ trống
  @IsOptional()
  @IsString()
  @MaxLength(100)
  room?: string | null;

  @IsOptional()
  @IsUrl({ protocols: ['https'], require_protocol: true }, { message: 'Link học phải bắt đầu bằng https://' })
  @MaxLength(500)
  meetingUrl?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  content?: string | null;
}

class SuaBuoiDto extends NoiDungBuoiDto {
  @IsOptional()
  @IsInt()
  teacherId?: number;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  startsAt?: Date;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  endsAt?: Date;

  // Chỉ cho hủy; mở lại thì tạo buổi mới
  @IsOptional()
  @IsIn(['CANCELLED'])
  status?: 'CANCELLED';
}

class TaoBuoiDto extends NoiDungBuoiDto {
  @IsInt()
  classId!: number;

  @IsInt()
  teacherId!: number;

  @Type(() => Date)
  @IsDate()
  startsAt!: Date;

  @Type(() => Date)
  @IsDate()
  endsAt!: Date;
}

class LocBuoiDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  classId?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  teacherId?: number;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  from?: Date;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  to?: Date;
}

// Chỉ tên lớp và giáo viên: không kèm danh sách học viên
const truongBuoi = {
  id: true,
  startsAt: true,
  endsAt: true,
  room: true,
  meetingUrl: true,
  content: true,
  status: true,
  class: { select: { id: true, code: true, name: true } },
  teacher: { select: { id: true, user: { select: { name: true } } } },
} as const;

type KhungBuoi = {
  classId: number;
  teacherId: number;
  startsAt: Date;
  endsAt: Date;
  room: string | null;
  meetingUrl: string | null;
};

// Chiều ngược lại (xếp lịch thực hành đè lên buổi lý thuyết) kiểm tra ở damBaoTrong
// shortcut: không rà lại khi chuyển học viên sang lớp khác; rà khi trung tâm hay chuyển lớp
async function damBaoBuoiTrong(tx: Prisma.TransactionClient, slot: KhungBuoi, excludeId?: number) {
  if (slot.endsAt <= slot.startsAt) throw new BadRequestException('Giờ kết thúc phải sau giờ bắt đầu');
  if (!slot.room && !slot.meetingUrl) throw new BadRequestException('Cần phòng học hoặc link học online');
  const teacher = await tx.teacherProfile.findFirst({
    where: { id: slot.teacherId, user: { isActive: true } },
    select: { id: true },
  });
  if (!teacher) throw new BadRequestException('Giáo viên không tồn tại hoặc đã khóa');

  const overlap = {
    status: { not: 'CANCELLED' },
    startsAt: { lt: slot.endsAt },
    endsAt: { gt: slot.startsAt },
  } as const;
  const hit = await tx.theorySchedule.findFirst({
    where: {
      ...overlap,
      id: excludeId ? { not: excludeId } : undefined,
      OR: [
        { teacherId: slot.teacherId },
        { classId: slot.classId },
        ...(slot.room ? [{ room: { equals: slot.room, mode: 'insensitive' as const } }] : []),
      ],
    },
    select: { id: true, teacherId: true, classId: true },
  });
  if (hit) {
    const who = hit.teacherId === slot.teacherId ? 'Giáo viên' : hit.classId === slot.classId ? 'Lớp' : 'Phòng học';
    throw new ConflictException(`${who} đã có buổi lý thuyết #${hit.id} trùng khung giờ`);
  }
  const practice = await tx.practiceSchedule.findFirst({
    where: {
      ...overlap,
      OR: [{ teacherId: slot.teacherId }, { enrollment: { classId: slot.classId } }],
    },
    select: { id: true, teacherId: true },
  });
  if (practice) {
    const who = practice.teacherId === slot.teacherId ? 'Giáo viên' : 'Học viên trong lớp';
    throw new ConflictException(`${who} đã có lịch thực hành #${practice.id} trùng khung giờ`);
  }
}

const chu = (value: string | null | undefined) => value?.trim() || null;

@Controller('api')
export class LichLyThuyetController {
  constructor(private readonly prisma: PrismaService) {}

  // shortcut: 500 buổi mới nhất; thêm phân trang khi nhiều buổi
  private danhSach(where: Prisma.TheoryScheduleWhereInput) {
    return this.prisma.theorySchedule.findMany({
      where,
      select: truongBuoi,
      orderBy: { startsAt: 'desc' },
      take: 500,
    });
  }

  @VaiTro('ADMIN')
  @Get('admin/theory-schedules')
  tatCa(@Query() { classId, teacherId, from, to }: LocBuoiDto) {
    return this.danhSach({
      classId,
      teacherId,
      endsAt: from ? { gt: from } : undefined,
      startsAt: to ? { lt: to } : undefined,
    });
  }

  @VaiTro('TEACHER')
  @Get('teacher/theory-schedules')
  lichGiaoVien(@NguoiHienTai() user: NguoiDangNhap) {
    return this.danhSach({ teacher: { userId: user.id } });
  }

  // Bảo lưu hoặc đã nghỉ thì không còn thấy lịch của lớp
  @VaiTro('STUDENT')
  @Get('student/theory-schedules')
  lichHocVien(@NguoiHienTai() user: NguoiDangNhap) {
    return this.danhSach({
      class: {
        enrollments: { some: { student: { userId: user.id }, status: { notIn: ['SUSPENDED', 'DROPPED'] } } },
      },
    });
  }

  @VaiTro('ADMIN')
  @Post('admin/theory-schedules')
  async tao(@NguoiHienTai() actor: NguoiDangNhap, @Body() dto: TaoBuoiDto, @Ip() ip: string) {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const found = await tx.trainingClass.findUnique({ where: { id: dto.classId }, select: { id: true } });
        if (!found) throw new BadRequestException('Lớp không tồn tại');
        const slot = {
          classId: dto.classId,
          teacherId: dto.teacherId,
          startsAt: dto.startsAt,
          endsAt: dto.endsAt,
          room: chu(dto.room),
          meetingUrl: chu(dto.meetingUrl),
        };
        await damBaoBuoiTrong(tx, slot);
        const row = await tx.theorySchedule.create({
          data: { ...slot, content: chu(dto.content), createdById: actor.id },
          select: truongBuoi,
        });
        const teacherBusyWarnings = await giaoVienBan(tx, slot.teacherId, slot.startsAt, slot.endsAt);
        await ghiNhatKy(tx, {
          actorId: actor.id,
          action: 'CREATE_THEORY_SCHEDULE',
          entity: 'TheorySchedule',
          entityId: row.id,
          ip,
          after: JSON.parse(JSON.stringify(slot)),
        });
        return { ...row, teacherBusyWarnings };
      }, mucCoLap);
    } catch (error) {
      doiLoi(error);
    }
  }

  // Không đổi lớp: hủy rồi tạo buổi mới
  @VaiTro('ADMIN')
  @Patch('admin/theory-schedules/:id')
  async capNhat(
    @NguoiHienTai() actor: NguoiDangNhap,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: SuaBuoiDto,
    @Ip() ip: string,
  ) {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const current = await tx.theorySchedule.findUnique({ where: { id } });
        if (!current) throw new NotFoundException('Không có buổi này');
        if (current.status === 'CANCELLED') throw new ConflictException('Buổi đã hủy');
        let data: Prisma.TheoryScheduleUncheckedUpdateInput = { status: 'CANCELLED' };
        if (dto.status !== 'CANCELLED') {
          const slot = {
            classId: current.classId,
            teacherId: dto.teacherId ?? current.teacherId,
            startsAt: dto.startsAt ?? current.startsAt,
            endsAt: dto.endsAt ?? current.endsAt,
            room: dto.room === undefined ? current.room : chu(dto.room),
            meetingUrl: dto.meetingUrl === undefined ? current.meetingUrl : chu(dto.meetingUrl),
          };
          await damBaoBuoiTrong(tx, slot, id);
          data = { ...slot, content: dto.content === undefined ? undefined : chu(dto.content) };
        }
        const row = await tx.theorySchedule.update({ where: { id }, data, select: truongBuoi });
        await ghiNhatKy(tx, {
          actorId: actor.id,
          action: dto.status === 'CANCELLED' ? 'CANCEL_THEORY_SCHEDULE' : 'UPDATE_THEORY_SCHEDULE',
          entity: 'TheorySchedule',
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
}
