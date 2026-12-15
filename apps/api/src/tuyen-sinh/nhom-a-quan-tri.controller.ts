import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Get,
  HttpCode,
  Ip,
  NotFoundException,
  Param,
  ParseEnumPipe,
  ParseIntPipe,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { BookingStatus, DocumentStatus, DocumentType, FeeStatus, FeeType } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { ghiNhatKy } from '../nhat-ky.js';
import { type NguoiDangNhap, NguoiHienTai, VaiTro } from '../xac-thuc/xac-thuc.js';
import { damBaoTrong, damBaoXe, doiLoi, mucCoLap, giaoVienBan } from '../thuc-hanh-lai-xe/thuc-hanh-lai-xe.controller.js';
import { PrismaService } from '../prisma/prisma.service.js';

class DuyetGiayToDto {
  @IsEnum(DocumentStatus)
  status!: DocumentStatus;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}

class DuyetDatLichDto {
  @IsEnum(BookingStatus)
  status!: 'APPROVED' | 'REJECTED';

  @IsOptional()
  @IsInt()
  vehicleId?: number; // Admin có thể đổi xe khi duyệt

  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}

class LocDatLichDto {
  @IsOptional()
  @IsEnum(BookingStatus)
  status?: BookingStatus;
}

class PhiDto {
  @IsInt()
  registrationId!: number;

  @IsEnum(FeeType)
  type!: FeeType;

  @IsInt()
  @Min(1000)
  @Max(100_000_000)
  amount!: number;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  description?: string;
}

class LocPhiDto {
  @IsOptional()
  @IsEnum(FeeStatus)
  status?: FeeStatus;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  registrationId?: number;
}

const truongDatLich = {
  id: true,
  startsAt: true,
  endsAt: true,
  hours: true,
  hourlyRate: true,
  amount: true,
  status: true,
  studentNote: true,
  reviewNote: true,
  reviewedAt: true,
  enrollmentId: true,
  enrollment: { select: { student: { select: { user: { select: { name: true } } } } } },
  teacher: { select: { id: true, user: { select: { name: true } } } },
  vehicle: { select: { id: true, plate: true } },
  scheduleId: true,
  feeId: true,
} as const;

const truongPhiPhatSinh = {
  id: true,
  type: true,
  amount: true,
  description: true,
  status: true,
  paidAt: true,
  createdAt: true,
  registration: { select: { id: true, code: true, fullName: true } },
} as const;

// Duyệt hồ sơ và lịch tập thêm (Admin), phí phát sinh (Admin + Kế toán)
@Controller('api')
export class NhomAQuanTriController {
  constructor(private readonly prisma: PrismaService) {}

  // ---- Checklist hồ sơ: Admin và tư vấn viên xác minh ----
  @VaiTro('ADMIN', 'CONSULTANT')
  @Get('admissions/registrations/:id/documents')
  async giayTo(@Param('id', ParseIntPipe) id: number) {
    const reg = await this.prisma.registration.findUnique({
      where: { id },
      select: { documents: { select: { type: true, status: true, note: true, verifiedAt: true, verifiedBy: { select: { name: true } } } } },
    });
    if (!reg) throw new NotFoundException('Không có hồ sơ này');
    return Object.values(DocumentType).map(
      (type) => reg.documents.find((d) => d.type === type) ?? { type, status: 'MISSING', note: null, verifiedAt: null, verifiedBy: null },
    );
  }

  @VaiTro('ADMIN', 'CONSULTANT')
  @Put('admissions/registrations/:id/documents/:type')
  @HttpCode(204)
  async duyetGiayTo(
    @NguoiHienTai() actor: NguoiDangNhap,
    @Param('id', ParseIntPipe) id: number,
    @Param('type', new ParseEnumPipe(DocumentType)) type: DocumentType,
    @Body() { status, note }: DuyetGiayToDto,
    @Ip() ip: string,
  ) {
    const verified = status === 'VERIFIED';
    await this.prisma.$transaction(async (tx) => {
      if (!(await tx.registration.findUnique({ where: { id }, select: { id: true } })))
        throw new NotFoundException('Không có hồ sơ này');
      const data = {
        status,
        note: note?.trim() || null,
        verifiedById: verified ? actor.id : null,
        verifiedAt: verified ? new Date() : null,
      };
      await tx.studentDocument.upsert({
        where: { registrationId_type: { registrationId: id, type } },
        update: data,
        create: { registrationId: id, type, ...data },
      });
      await ghiNhatKy(tx, { actorId: actor.id, action: 'REVIEW_DOCUMENT', entity: 'Registration', entityId: id, ip, after: { type, status } });
    });
  }

  // ---- Lịch tập sa hình thêm ----
  @VaiTro('ADMIN')
  @Get('admin/extra-bookings')
  datLich(@Query() { status }: LocDatLichDto) {
    return this.prisma.extraPracticeBooking.findMany({
      where: { status },
      select: truongDatLich,
      orderBy: [{ status: 'asc' }, { startsAt: 'asc' }],
      take: 500,
    });
  }

  // Duyệt = tạo lịch thực hành cho giáo viên đang phụ trách (BR11, BR03) + khoản phí phát sinh
  @VaiTro('ADMIN')
  @Post('admin/extra-bookings/:id/review')
  async duyet(
    @NguoiHienTai() actor: NguoiDangNhap,
    @Param('id', ParseIntPipe) id: number,
    @Body() { status, vehicleId, note }: DuyetDatLichDto,
    @Ip() ip: string,
  ) {
    if (status !== 'APPROVED' && status !== 'REJECTED') throw new BadRequestException('Chỉ duyệt hoặc từ chối');
    try {
      return await this.prisma.$transaction(async (tx) => {
        const b = await tx.extraPracticeBooking.findUnique({
          where: { id },
          select: {
            status: true,
            enrollmentId: true,
            startsAt: true,
            endsAt: true,
            amount: true,
            hours: true,
            vehicleId: true,
            enrollment: {
              select: {
                status: true,
                registrationId: true,
                registration: { select: { course: { select: { licenseClassCode: true, transmission: true } } } },
                assignments: { where: { endedAt: null }, take: 1, select: { teacherId: true } },
              },
            },
          },
        });
        if (!b) throw new NotFoundException('Không có đơn này');
        if (b.status !== 'PENDING') throw new ConflictException('Đơn không còn ở trạng thái chờ duyệt');
        const reviewed = { reviewedById: actor.id, reviewedAt: new Date(), reviewNote: note?.trim() || null };
        if (status === 'REJECTED') {
          await tx.extraPracticeBooking.update({ where: { id }, data: { status, ...reviewed } });
          await ghiNhatKy(tx, { actorId: actor.id, action: 'REJECT_EXTRA_BOOKING', entity: 'ExtraPracticeBooking', entityId: id, ip });
          return { id, status, teacherBusyWarnings: [] };
        }
        if (b.enrollment.status !== 'STUDYING') throw new BadRequestException('Học viên không còn ở trạng thái đang học');
        const teacherId = b.enrollment.assignments[0]?.teacherId;
        if (!teacherId) throw new BadRequestException('Học viên chưa có giáo viên phụ trách');
        const vehicle = vehicleId ?? b.vehicleId;
        if (vehicle) await damBaoXe(tx, vehicle, b.enrollment.registration.course);
        const slot = { enrollmentId: b.enrollmentId, teacherId, vehicleId: vehicle ?? null, startsAt: b.startsAt, endsAt: b.endsAt };
        await damBaoTrong(tx, slot);
        const schedule = await tx.practiceSchedule.create({
          data: { ...slot, content: 'Tập sa hình thêm', createdById: actor.id },
          select: { id: true },
        });
        const fee = await tx.incidentalFee.create({
          data: {
            registrationId: b.enrollment.registrationId,
            type: 'EXTRA_PRACTICE',
            amount: b.amount,
            description: `Tập sa hình thêm ${b.hours} giờ`,
            createdById: actor.id,
          },
          select: { id: true },
        });
        await tx.extraPracticeBooking.update({
          where: { id },
          data: { status, teacherId, vehicleId: vehicle, scheduleId: schedule.id, feeId: fee.id, ...reviewed },
        });
        await ghiNhatKy(tx, {
          actorId: actor.id,
          action: 'APPROVE_EXTRA_BOOKING',
          entity: 'ExtraPracticeBooking',
          entityId: id,
          ip,
          after: { scheduleId: schedule.id, feeId: fee.id },
        });
        return { id, status, scheduleId: schedule.id, feeId: fee.id, teacherBusyWarnings: await giaoVienBan(tx, teacherId, b.startsAt, b.endsAt) };
      }, mucCoLap);
    } catch (error) {
      doiLoi(error);
    }
  }

  // ---- Phí phát sinh ----
  @VaiTro('ADMIN', 'ACCOUNTANT')
  @Get('admin/fees')
  phi(@Query() { status, registrationId }: LocPhiDto) {
    return this.prisma.incidentalFee.findMany({
      where: { status, registrationId },
      select: truongPhiPhatSinh,
      orderBy: { createdAt: 'desc' },
      take: 500,
    });
  }

  @VaiTro('ADMIN', 'ACCOUNTANT')
  @Post('admin/fees')
  async taoPhi(@NguoiHienTai() actor: NguoiDangNhap, @Body() dto: PhiDto, @Ip() ip: string) {
    return this.prisma.$transaction(async (tx) => {
      if (!(await tx.registration.findUnique({ where: { id: dto.registrationId }, select: { id: true } })))
        throw new NotFoundException('Không có hồ sơ này');
      const row = await tx.incidentalFee.create({
        data: Object.assign({}, dto, { description: dto.description?.trim() || null, createdById: actor.id }),
        select: truongPhiPhatSinh,
      });
      await ghiNhatKy(tx, { actorId: actor.id, action: 'CREATE_FEE', entity: 'IncidentalFee', entityId: row.id, ip, after: { type: dto.type, amount: dto.amount } });
      return row;
    });
  }

  // Ghi nhận thu tiền mặt; điều kiện status UNPAID chặn ghi nhận hai lần
  @VaiTro('ADMIN', 'ACCOUNTANT')
  @Post('admin/fees/:id/pay')
  @HttpCode(204)
  async thu(@NguoiHienTai() actor: NguoiDangNhap, @Param('id', ParseIntPipe) id: number, @Ip() ip: string) {
    await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.incidentalFee.updateMany({
        where: { id, status: 'UNPAID' },
        data: { status: 'PAID', paidAt: new Date(), recordedById: actor.id },
      });
      if (!count) throw new ConflictException('Khoản phí không ở trạng thái chưa thu');
      await ghiNhatKy(tx, { actorId: actor.id, action: 'PAY_FEE', entity: 'IncidentalFee', entityId: id, ip });
    });
  }

  @VaiTro('ADMIN', 'ACCOUNTANT')
  @Post('admin/fees/:id/cancel')
  @HttpCode(204)
  async huyPhi(@NguoiHienTai() actor: NguoiDangNhap, @Param('id', ParseIntPipe) id: number, @Ip() ip: string) {
    await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.incidentalFee.updateMany({ where: { id, status: 'UNPAID' }, data: { status: 'CANCELLED' } });
      if (!count) throw new ConflictException('Chỉ hủy được khoản phí chưa thu');
      await ghiNhatKy(tx, { actorId: actor.id, action: 'CANCEL_FEE', entity: 'IncidentalFee', entityId: id, ip });
    });
  }
}
