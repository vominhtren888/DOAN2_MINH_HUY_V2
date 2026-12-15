import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  ForbiddenException,
  Get,
  HttpCode,
  Ip,
  Param,
  ParseEnumPipe,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  ServiceUnavailableException,
} from '@nestjs/common';
import { DocumentType, type Prisma } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsBoolean, IsDate, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { ghiNhatKy } from '../nhat-ky.js';
import { type NguoiDangNhap, NguoiHienTai, VaiTro } from '../xac-thuc/xac-thuc.js';
import { damBaoXe } from '../thuc-hanh-lai-xe/thuc-hanh-lai-xe.controller.js';
import { truongDangKyThi, kemDieuKien } from '../ky-thi/ky-thi.controller.js';
import { PrismaService } from '../prisma/prisma.service.js';

export const LOAI_GIAY_TO = Object.values(DocumentType);
export const KHOA_GIA_TAP_THEM = 'extra_practice_fee'; // đ/giờ, bảng settings (BR16)

class GiayToDto {
  @IsInt()
  registrationId!: number;

  @IsBoolean()
  submitted!: boolean;
}

class CauSaiDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  enrollmentId?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(200)
  limit?: number;
}

class DatLichDto {
  @IsInt()
  enrollmentId!: number;

  @Type(() => Date)
  @IsDate()
  startsAt!: Date;

  @IsInt()
  @Min(1)
  @Max(4)
  hours!: number;

  @IsOptional()
  @IsInt()
  vehicleId?: number;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}

const truongDatLich = {
  id: true,
  enrollmentId: true,
  startsAt: true,
  endsAt: true,
  hours: true,
  hourlyRate: true,
  amount: true,
  status: true,
  studentNote: true,
  reviewNote: true,
  reviewedAt: true,
  vehicle: { select: { plate: true } },
  teacher: { select: { user: { select: { name: true } } } },
  scheduleId: true,
  fee: { select: { id: true, status: true } },
  createdAt: true,
} as const;

// Hồ sơ đăng ký của chính học viên: đi qua enrollment → student.userId
const hoSoCuaToi = (user: NguoiDangNhap): Prisma.RegistrationWhereInput => ({
  enrollment: { student: { userId: user.id } },
});

// Cổng học viên phần Nhóm A: mọi truy vấn lọc theo người đăng nhập
@VaiTro('STUDENT')
@Controller('api/student')
export class HocVienBoSungController {
  constructor(private readonly prisma: PrismaService) {}

  // Đủ 3 loại giấy; loại chưa có dòng thì coi là MISSING
  @Get('documents')
  async giayTo(@NguoiHienTai() user: NguoiDangNhap) {
    const regs = await this.prisma.registration.findMany({
      where: hoSoCuaToi(user),
      select: { id: true, code: true, documents: { select: { type: true, status: true, note: true, verifiedAt: true } } },
    });
    return regs.map(({ documents, ...reg }) => ({
      ...reg,
      documents: LOAI_GIAY_TO.map(
        (type) => documents.find((d) => d.type === type) ?? { type, status: 'MISSING', note: null, verifiedAt: null },
      ),
    }));
  }

  // Học viên chỉ báo đã nộp / chưa nộp; giấy đã được xác minh thì không đổi được
  @Patch('documents/:type')
  @HttpCode(204)
  async danhDauGiayTo(
    @NguoiHienTai() user: NguoiDangNhap,
    @Param('type', new ParseEnumPipe(DocumentType)) type: DocumentType,
    @Body() { registrationId, submitted }: GiayToDto,
  ) {
    const reg = await this.prisma.registration.findFirst({
      where: { AND: [{ id: registrationId }, hoSoCuaToi(user)] },
      select: { id: true, documents: { where: { type }, select: { status: true } } },
    });
    if (!reg) throw new ForbiddenException();
    if (reg.documents[0]?.status === 'VERIFIED') throw new ConflictException('Giấy tờ đã được xác minh');
    const status = submitted ? 'SUBMITTED' : 'MISSING';
    await this.prisma.studentDocument.upsert({
      where: { registrationId_type: { registrationId, type } },
      update: { status },
      create: { registrationId, type, status },
    });
  }

  // Ôn lại: câu sai nhiều nhất trong các bài thi đã nộp, đọc thẳng từ exam_attempt_answers
  @Get('wrong-questions')
  async cauSai(@NguoiHienTai() user: NguoiDangNhap, @Query() { enrollmentId, limit = 50 }: CauSaiDto) {
    const groups = await this.prisma.examAttemptAnswer.groupBy({
      by: ['questionId'],
      where: {
        isCorrect: false,
        attempt: { submittedAt: { not: null }, enrollment: { id: enrollmentId, student: { userId: user.id } } },
        question: { isActive: true },
      },
      _count: { questionId: true },
      orderBy: { _count: { questionId: 'desc' } },
      take: limit,
    });
    const questions = await this.prisma.question.findMany({
      where: { id: { in: groups.map((g) => g.questionId) } },
      select: {
        id: true,
        content: true,
        imageUrl: true,
        isCritical: true,
        explanation: true,
        answers: { select: { id: true, content: true, isCorrect: true }, orderBy: { order: 'asc' } },
      },
    });
    return groups.flatMap((g) => {
      const question = questions.find((q) => q.id === g.questionId);
      return question ? [{ ...question, wrongCount: g._count.questionId }] : [];
    });
  }

  @Get('extra-bookings')
  datLich(@NguoiHienTai() user: NguoiDangNhap) {
    return this.prisma.extraPracticeBooking.findMany({
      where: { enrollment: { student: { userId: user.id } } },
      select: truongDatLich,
      orderBy: { startsAt: 'desc' },
      take: 200,
    });
  }

  // Giá lấy từ settings và chốt vào đơn; số tiền do backend tính
  @Post('extra-bookings')
  async dat(@NguoiHienTai() user: NguoiDangNhap, @Body() dto: DatLichDto, @Ip() ip: string) {
    if (dto.startsAt <= new Date()) throw new BadRequestException('Chỉ đặt được giờ trong tương lai');
    const [enrollment, rate] = await Promise.all([
      this.prisma.enrollment.findFirst({
        where: { id: dto.enrollmentId, student: { userId: user.id } },
        select: {
          status: true,
          registration: { select: { course: { select: { licenseClassCode: true, transmission: true } } } },
        },
      }),
      this.prisma.setting.findUnique({ where: { key: KHOA_GIA_TAP_THEM } }),
    ]);
    if (!enrollment) throw new ForbiddenException();
    if (enrollment.status !== 'STUDYING') throw new BadRequestException('Chỉ đặt khi đang học');
    const hourlyRate = Number(rate?.value);
    if (!Number.isInteger(hourlyRate) || hourlyRate <= 0)
      throw new ServiceUnavailableException('Trung tâm chưa cấu hình giá giờ tập thêm');
    return this.prisma.$transaction(async (tx) => {
      if (dto.vehicleId) await damBaoXe(tx, dto.vehicleId, enrollment.registration.course);
      const row = await tx.extraPracticeBooking.create({
        data: {
          enrollmentId: dto.enrollmentId,
          startsAt: dto.startsAt,
          endsAt: new Date(+dto.startsAt + dto.hours * 3600_000),
          hours: dto.hours,
          hourlyRate,
          amount: hourlyRate * dto.hours,
          vehicleId: dto.vehicleId,
          studentNote: dto.note?.trim() || null,
        },
        select: truongDatLich,
      });
      await ghiNhatKy(tx, {
        actorId: user.id,
        action: 'CREATE_EXTRA_BOOKING',
        entity: 'ExtraPracticeBooking',
        entityId: row.id,
        ip,
        after: { hours: row.hours, amount: row.amount },
      });
      return row;
    });
  }

  @Post('extra-bookings/:id/cancel')
  @HttpCode(204)
  async huy(@NguoiHienTai() user: NguoiDangNhap, @Param('id', ParseIntPipe) id: number) {
    const { count } = await this.prisma.extraPracticeBooking.updateMany({
      where: { id, status: 'PENDING', enrollment: { student: { userId: user.id } } },
      data: { status: 'CANCELLED' },
    });
    if (!count) throw new ConflictException('Không hủy được đơn này');
  }

  // Kỳ thi của mình kèm 4 điều kiện và kết quả
  @Get('exam-registrations') // không dùng 'exams': trùng GET student/exams (thi thử) của DeThiController
  async kyThi(@NguoiHienTai() user: NguoiDangNhap) {
    const rows = await this.prisma.examRegistration.findMany({
      where: { enrollment: { student: { userId: user.id } } },
      select: truongDangKyThi,
      orderBy: { session: { examDate: 'desc' } },
    });
    return kemDieuKien(this.prisma, rows);
  }

  @Get('fees')
  phi(@NguoiHienTai() user: NguoiDangNhap) {
    return this.prisma.incidentalFee.findMany({
      where: { registration: hoSoCuaToi(user), status: { not: 'CANCELLED' } },
      select: { id: true, type: true, amount: true, description: true, status: true, paidAt: true, createdAt: true },
      orderBy: { createdAt: 'desc' },
    });
  }
}
