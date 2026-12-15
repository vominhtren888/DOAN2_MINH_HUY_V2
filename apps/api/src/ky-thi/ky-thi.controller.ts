import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  HttpCode,
  Ip,
  NotFoundException,
  Param,
  ParseIntPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { ExamKind, ExamResult, Prisma } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsBoolean, IsDate, IsEnum, IsIn, IsInt, IsNumber, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { ghiNhatKy } from '../nhat-ky.js';
import { type NguoiDangNhap, NguoiHienTai, VaiTro } from '../xac-thuc/xac-thuc.js';
import { phamViGhiDanh } from '../ghi-danh/ghi-danh.controller.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { taiDieuKien } from './dieu-kien-du-thi.js';

class KyThiDto {
  @IsEnum(ExamKind)
  kind!: ExamKind;

  @IsIn(['B', 'C1'], { message: 'Chỉ có hạng B và C1' })
  licenseClassCode!: string;

  @Type(() => Date)
  @IsDate()
  examDate!: Date;

  @Type(() => Date)
  @IsDate()
  tuitionDueDate!: Date;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  location?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  note?: string;
}

class SuaKyThiDto {
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  examDate?: Date;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  tuitionDueDate?: Date;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  location?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  note?: string;
}

class ThemDto {
  @IsInt()
  enrollmentId!: number;
}

class DiemDto {
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(10)
  score!: number;
}

class DuyetDto {
  @IsBoolean()
  approve!: boolean;
}

class KetQuaDto {
  @IsEnum(ExamResult)
  result!: ExamResult;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}

class SanSangDto {
  @IsBoolean()
  ready!: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  comment?: string; // kỹ năng cần bổ túc
}

// Không có CCCD, ngày sinh, SĐT
export const truongDangKyThi = {
  id: true,
  enrollmentId: true,
  status: true,
  teacherReadinessConfirmed: true,
  teacherComment: true,
  teacherConfirmedAt: true,
  simulationScore: true,
  approvedAt: true,
  result: true,
  resultNote: true,
  session: { select: { id: true, kind: true, licenseClassCode: true, examDate: true, tuitionDueDate: true, location: true } },
  enrollment: { select: { student: { select: { user: { select: { name: true } } } } } },
} as const;

// Kèm 4 điều kiện tính tại thời điểm xem
export async function kemDieuKien<T extends Prisma.ExamRegistrationGetPayload<{ select: typeof truongDangKyThi }>>(
  db: Prisma.TransactionClient,
  rows: T[],
) {
  const map = await taiDieuKien(db, rows);
  return rows.map((r) => ({ ...r, simulationScore: r.simulationScore === null ? null : Number(r.simulationScore), eligibility: map.get(r.id) ?? null }));
}

@Controller('api')
export class KyThiController {
  constructor(private readonly prisma: PrismaService) {}

  @VaiTro('ADMIN')
  @Get('admin/exam-sessions')
  danhSach() {
    return this.prisma.examSession.findMany({
      orderBy: { examDate: 'desc' },
      take: 200,
      include: { _count: { select: { registrations: true } } },
    });
  }

  @VaiTro('ADMIN')
  @Post('admin/exam-sessions')
  async tao(@NguoiHienTai() actor: NguoiDangNhap, @Body() dto: KyThiDto, @Ip() ip: string) {
    if (dto.tuitionDueDate > dto.examDate) throw new BadRequestException('Hạn đóng học phí phải trước ngày thi');
    return this.prisma.$transaction(async (tx) => {
      const row = await tx.examSession.create({ data: Object.assign({}, dto, { createdById: actor.id }) });
      await ghiNhatKy(tx, { actorId: actor.id, action: 'CREATE_EXAM_SESSION', entity: 'ExamSession', entityId: row.id, ip });
      return row;
    });
  }

  @VaiTro('ADMIN')
  @Patch('admin/exam-sessions/:id')
  async capNhat(
    @NguoiHienTai() actor: NguoiDangNhap,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: SuaKyThiDto,
    @Ip() ip: string,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const current = await tx.examSession.findUnique({ where: { id } });
      if (!current) throw new NotFoundException('Không có kỳ thi này');
      if ((dto.tuitionDueDate ?? current.tuitionDueDate) > (dto.examDate ?? current.examDate))
        throw new BadRequestException('Hạn đóng học phí phải trước ngày thi');
      const row = await tx.examSession.update({ where: { id }, data: dto });
      await ghiNhatKy(tx, { actorId: actor.id, action: 'UPDATE_EXAM_SESSION', entity: 'ExamSession', entityId: id, ip });
      return row;
    });
  }

  @VaiTro('ADMIN')
  @Get('admin/exam-sessions/:id')
  async chiTiet(@Param('id', ParseIntPipe) id: number) {
    const session = await this.prisma.examSession.findUnique({ where: { id } });
    if (!session) throw new NotFoundException('Không có kỳ thi này');
    const rows = await this.prisma.examRegistration.findMany({
      where: { sessionId: id },
      select: truongDangKyThi,
      orderBy: { id: 'asc' },
    });
    return { ...session, registrations: await kemDieuKien(this.prisma, rows) };
  }

  // Hạn đợt 2 của hồ sơ là nguồn chính; chỉ điền theo kỳ thi khi đang trống
  @VaiTro('ADMIN')
  @Post('admin/exam-sessions/:id/registrations')
  async them(
    @NguoiHienTai() actor: NguoiDangNhap,
    @Param('id', ParseIntPipe) id: number,
    @Body() { enrollmentId }: ThemDto,
    @Ip() ip: string,
  ) {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const [session, enrollment] = await Promise.all([
          tx.examSession.findUnique({ where: { id } }),
          tx.enrollment.findUnique({
            where: { id: enrollmentId },
            select: {
              status: true,
              registration: {
                select: { id: true, feeSchedule: true, installment2DueDate: true, course: { select: { licenseClassCode: true } } },
              },
            },
          }),
        ]);
        if (!session) throw new NotFoundException('Không có kỳ thi này');
        if (!enrollment) throw new NotFoundException('Không có ghi danh này');
        if (enrollment.registration.course.licenseClassCode !== session.licenseClassCode)
          throw new BadRequestException('Học viên không đúng hạng của kỳ thi');
        if (!['STUDYING', 'COMPLETED', 'EXAMINING'].includes(enrollment.status))
          throw new BadRequestException('Học viên không ở trạng thái được dự thi');
        const reg = enrollment.registration;
        if (!reg.installment2DueDate && reg.feeSchedule.length >= 2)
          await tx.registration.update({ where: { id: reg.id }, data: { installment2DueDate: session.tuitionDueDate } });
        const row = await tx.examRegistration.create({ data: { sessionId: id, enrollmentId }, select: truongDangKyThi });
        await ghiNhatKy(tx, {
          actorId: actor.id,
          action: 'ADD_EXAM_REGISTRATION',
          entity: 'ExamRegistration',
          entityId: row.id,
          ip,
          after: { sessionId: id, enrollmentId },
        });
        return row;
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002')
        throw new ConflictException('Học viên đã có trong kỳ thi này');
      throw error;
    }
  }

  @VaiTro('ADMIN')
  @Delete('admin/exam-registrations/:id')
  @HttpCode(204)
  async xoa(@NguoiHienTai() actor: NguoiDangNhap, @Param('id', ParseIntPipe) id: number, @Ip() ip: string) {
    await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.examRegistration.deleteMany({ where: { id, status: 'PENDING' } });
      if (!count) throw new ConflictException('Chỉ gỡ được học viên đang chờ duyệt');
      await ghiNhatKy(tx, { actorId: actor.id, action: 'REMOVE_EXAM_REGISTRATION', entity: 'ExamRegistration', entityId: id, ip });
    });
  }

  @VaiTro('ADMIN')
  @Patch('admin/exam-registrations/:id/simulation')
  async moPhong(
    @NguoiHienTai() actor: NguoiDangNhap,
    @Param('id', ParseIntPipe) id: number,
    @Body() { score }: DiemDto,
    @Ip() ip: string,
  ) {
    await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.examRegistration.updateMany({
        where: { id, status: 'PENDING' },
        data: { simulationScore: score },
      });
      if (!count) throw new ConflictException('Chỉ nhập điểm khi đang chờ duyệt');
      await ghiNhatKy(tx, { actorId: actor.id, action: 'SET_SIMULATION_SCORE', entity: 'ExamRegistration', entityId: id, ip, after: { score } });
    });
    return this.mot(id);
  }

  // Duyệt chỉ khi đủ 4 điều kiện và giáo viên đã xác nhận; chụp lại kết quả kiểm tra
  @VaiTro('ADMIN')
  @Post('admin/exam-registrations/:id/review')
  async duyet(
    @NguoiHienTai() actor: NguoiDangNhap,
    @Param('id', ParseIntPipe) id: number,
    @Body() { approve }: DuyetDto,
    @Ip() ip: string,
  ) {
    await this.prisma.$transaction(async (tx) => {
      const row = await tx.examRegistration.findUnique({ where: { id }, select: truongDangKyThi });
      if (!row) throw new NotFoundException('Không có đăng ký dự thi này');
      if (row.status !== 'PENDING') throw new ConflictException('Đăng ký không còn ở trạng thái chờ duyệt');
      const [{ eligibility }] = await kemDieuKien(tx, [row]);
      if (approve && !eligibility?.allMet) throw new BadRequestException('Học viên chưa đủ điều kiện dự thi');
      const { count } = await tx.examRegistration.updateMany({
        where: { id, status: 'PENDING' },
        data: {
          status: approve ? 'APPROVED' : 'REJECTED',
          eligibilitySnapshot: eligibility as unknown as Prisma.InputJsonObject,
          approvedById: actor.id,
          approvedAt: new Date(),
        },
      });
      if (!count) throw new ConflictException('Đăng ký vừa được người khác duyệt');
      await ghiNhatKy(tx, {
        actorId: actor.id,
        action: approve ? 'APPROVE_EXAM_REGISTRATION' : 'REJECT_EXAM_REGISTRATION',
        entity: 'ExamRegistration',
        entityId: id,
        ip,
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    return this.mot(id);
  }

  @VaiTro('ADMIN')
  @Patch('admin/exam-registrations/:id/result')
  async ketQua(
    @NguoiHienTai() actor: NguoiDangNhap,
    @Param('id', ParseIntPipe) id: number,
    @Body() { result, note }: KetQuaDto,
    @Ip() ip: string,
  ) {
    await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.examRegistration.updateMany({
        where: { id, status: 'APPROVED' },
        data: { result, resultNote: note?.trim() || null, resultRecordedById: actor.id },
      });
      if (!count) throw new ConflictException('Chỉ nhập kết quả cho học viên đã được duyệt dự thi');
      await ghiNhatKy(tx, { actorId: actor.id, action: 'SET_EXAM_RESULT', entity: 'ExamRegistration', entityId: id, ip, after: { result } });
      if (result === 'RETAKE') {
        // BR22: học viên chưa đạt được báo trong thông báo trên web
        const reg = await tx.examRegistration.findUnique({
          where: { id },
          select: { enrollment: { select: { student: { select: { userId: true } } } }, session: { select: { examDate: true } } },
        });
        const userId = reg?.enrollment.student.userId;
        if (userId)
          await tx.notification.create({
            data: {
              title: 'Kết quả thi: cần thi lại',
              body: 'Bạn chưa đạt kỳ thi vừa rồi. Tư vấn viên sẽ hỗ trợ bạn đăng ký lịch thi bổ sung với Trường; liên hệ trung tâm nếu cần hỏi thêm.',
              createdById: actor.id,
              recipients: { create: { userId } },
            },
          });
      }
    });
    return this.mot(id);
  }

  // Giáo viên chỉ thấy đăng ký dự thi của học viên đang được phân công
  @VaiTro('TEACHER')
  @Get('teacher/exam-registrations')
  async danhSachGiaoVien(@NguoiHienTai() user: NguoiDangNhap) {
    const rows = await this.prisma.examRegistration.findMany({
      where: { enrollment: phamViGhiDanh(user) },
      select: truongDangKyThi,
      orderBy: { session: { examDate: 'desc' } },
      take: 200,
    });
    return kemDieuKien(this.prisma, rows);
  }

  @VaiTro('TEACHER')
  @Post('teacher/exam-registrations/:id/readiness')
  async sanSang(
    @NguoiHienTai() user: NguoiDangNhap,
    @Param('id', ParseIntPipe) id: number,
    @Body() { ready, comment }: SanSangDto,
    @Ip() ip: string,
  ) {
    await this.prisma.$transaction(async (tx) => {
      const own = await tx.examRegistration.findFirst({
        where: { id, enrollment: phamViGhiDanh(user) },
        select: { status: true },
      });
      if (!own) throw new ForbiddenException();
      if (own.status !== 'PENDING') throw new ConflictException('Đăng ký đã được duyệt, không đổi xác nhận được');
      await tx.examRegistration.update({
        where: { id },
        data: {
          teacherReadinessConfirmed: ready,
          teacherComment: comment?.trim() || null,
          teacherConfirmedById: user.id,
          teacherConfirmedAt: new Date(),
        },
      });
      await ghiNhatKy(tx, { actorId: user.id, action: 'CONFIRM_EXAM_READINESS', entity: 'ExamRegistration', entityId: id, ip, after: { ready } });
    });
    const [row] = await kemDieuKien(
      this.prisma,
      await this.prisma.examRegistration.findMany({ where: { id }, select: truongDangKyThi }),
    );
    return row;
  }

  private async mot(id: number) {
    const rows = await this.prisma.examRegistration.findMany({ where: { id }, select: truongDangKyThi });
    return (await kemDieuKien(this.prisma, rows))[0];
  }
}
