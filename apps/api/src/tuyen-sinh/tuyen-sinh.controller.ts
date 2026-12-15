import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Delete,
  Get,
  HttpCode,
  Ip,
  NotFoundException,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Put,
  Query,
  ServiceUnavailableException,
} from '@nestjs/common';
import { IntakeStatus, LeadSource, Prisma, RegistrationStatus } from '@prisma/client';
import bcrypt from 'bcrypt';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsDate,
  IsEmail,
  IsEnum,
  IsIn,
  IsInt,
  IsISO8601,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { randomBytes } from 'node:crypto';
import { ghiNhatKy } from '../nhat-ky.js';
import { type NguoiDangNhap, NguoiHienTai, VaiTro } from '../xac-thuc/xac-thuc.js';
import { NormalizedEmail } from '../xac-thuc/dto.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { nhanKhoaHoc, daCauHinhMail, guiMailDangKy } from './mail.js';
import { giaiMaCccd } from './cccd.js';
import { trangThaiTiepTheo } from './quy-tac.js';

const CatKhoangTrang = () =>
  Transform(({ value }) => (typeof value === 'string' ? value.trim() : value));

export class LocDto {
  @IsOptional()
  @IsIn(Object.values(RegistrationStatus))
  status?: RegistrationStatus;

  @IsOptional()
  @IsEnum(LeadSource)
  leadSource?: LeadSource;

  // true = chỉ hồ sơ có lịch gọi lại đến hạn (từ nay trở về trước, tính hết hôm nay)
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  callbackDue?: boolean;
}

export class NguonKhachDto {
  @IsOptional()
  @IsEnum(LeadSource)
  leadSource?: LeadSource;

  // null = xóa lịch hẹn
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  nextCallbackAt?: Date | null;
}

export class DoiTrangThaiDto {
  @IsIn(Object.values(RegistrationStatus), {
    message: 'Trạng thái không hợp lệ',
  })
  status!: RegistrationStatus;

  @IsOptional()
  @CatKhoangTrang()
  @IsString()
  @MaxLength(500)
  note?: string;
}

export class GhiChuDto {
  @CatKhoangTrang()
  @IsString()
  @IsNotEmpty({ message: 'Chưa nhập ghi chú' })
  @MaxLength(500)
  note!: string;
}

export class TaiKhoanDto {
  @NormalizedEmail()
  @IsEmail({}, { message: 'Email không hợp lệ' })
  @Matches(/@gmail\.com$/, { message: 'Học viên phải dùng địa chỉ @gmail.com' })
  email!: string;
}

export class GhiDanhDto {
  @IsInt({ message: 'Chưa chọn lớp' })
  classId!: number;
}

export class LopDto {
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  )
  @Matches(/^[A-Z0-9-]{2,20}$/, {
    message: 'Mã lớp gồm 2 đến 20 chữ, số hoặc gạch nối',
  })
  code!: string;

  @CatKhoangTrang()
  @IsString()
  @IsNotEmpty({ message: 'Chưa nhập tên lớp' })
  @MaxLength(100)
  name!: string;

  @IsIn(['B', 'C1'], { message: 'Chỉ có hạng B và C1' })
  licenseClassCode!: string;

  @IsISO8601({ strict: true }, { message: 'Ngày bắt đầu không hợp lệ' })
  startDate!: string;
}

export class DotDto {
  @IsIn(['B', 'C1'], { message: 'Chỉ có hạng B và C1' })
  licenseClassCode!: string;

  // Cột DATE: chỉ nhận YYYY-MM-DD để không lệch ngày
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'Ngày khai giảng không hợp lệ' })
  @IsISO8601({ strict: true }, { message: 'Ngày khai giảng không hợp lệ' })
  startDate!: string;

  @IsInt() @Min(1) @Max(500) capacity!: number;

  @IsIn(Object.values(IntakeStatus), { message: 'Trạng thái đợt không hợp lệ' })
  status!: IntakeStatus;
}

export class DaXuLyDto {
  @IsBoolean()
  handled!: boolean;
}

const trung = (error: unknown) =>
  error instanceof Prisma.PrismaClientKnownRequestError &&
  error.code === 'P2002';

const truongKhoaHoc = {
  select: { licenseClassCode: true, transmission: true },
} as const;

// Kế toán, giáo viên, học viên không đọc hồ sơ tuyển sinh
@VaiTro('ADMIN', 'CONSULTANT')
@Controller('api/admissions')
export class TuyenSinhController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('registrations')
  async danhSach(@Query() { status, leadSource, callbackDue }: LocDto) {
    // Hết ngày hôm nay theo giờ Việt Nam, không phụ thuộc múi giờ máy chủ
    const vnToday = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });
    const endOfToday = new Date(`${vnToday}T23:59:59.999+07:00`);
    const [items, counts] = await Promise.all([
      // shortcut: 200 hồ sơ mới nhất; thêm phân trang và tìm kiếm khi nhiều hơn
      this.prisma.registration.findMany({
        where: { status, leadSource, nextCallbackAt: callbackDue ? { lte: endOfToday } : undefined },
        orderBy: callbackDue ? { nextCallbackAt: 'asc' } : { createdAt: 'desc' },
        take: 200,
        // Danh sách không kèm CCCD, ngày sinh, địa chỉ
        select: {
          id: true,
          code: true,
          fullName: true,
          phone: true,
          status: true,
          leadSource: true,
          nextCallbackAt: true,
          createdAt: true,
          course: truongKhoaHoc,
        },
      }),
      this.prisma.registration.groupBy({ by: ['status'], _count: true }),
    ]);
    return {
      items,
      counts: Object.fromEntries(counts.map((c) => [c.status, c._count])),
    };
  }

  @Get('registrations/:id')
  async chiTiet(
    @NguoiHienTai() actor: NguoiDangNhap,
    @Param('id', ParseIntPipe) id: number,
    @Ip() ip: string,
  ) {
    const found = await this.prisma.registration.findUnique({
      where: { id },
      include: {
        course: truongKhoaHoc,
        intake: { select: { startDate: true } },
        enrollment: {
          select: { class: { select: { code: true, name: true } } },
        },
        logs: {
          orderBy: { createdAt: 'desc' },
          include: { changedBy: { select: { name: true } } },
        },
      },
    });
    if (!found) throw new NotFoundException('Không có hồ sơ này');
    const { nationalIdEnc, nationalIdHash, ...registration } = found;
    let nationalId: string | null = null;
    try {
      nationalId = giaiMaCccd(nationalIdEnc);
    } catch {
      // thiếu hoặc sai khóa: vẫn mở được hồ sơ, chỉ không hiện CCCD
    }
    // BR24: chỉ ADMIN xem CCCD đầy đủ; tư vấn viên thấy 6 số đầu, còn lại che
    if (nationalId && actor.role !== 'ADMIN') nationalId = `${nationalId.slice(0, 6)}******`;
    const [duplicates, account, classes] = await Promise.all([
      // cảnh báo trùng CCCD: chỉ trả mã và trạng thái hồ sơ khác, không lộ số
      this.prisma.registration.findMany({
        where: { nationalIdHash, id: { not: id } },
        select: { code: true, status: true },
        orderBy: { createdAt: 'desc' },
      }),
      found.email
        ? this.prisma.user.findFirst({
            where: { email: found.email, role: 'STUDENT' },
            select: { name: true, email: true },
          })
        : null,
      this.prisma.trainingClass.findMany({
        where: { licenseClassCode: found.course.licenseClassCode },
        orderBy: { startDate: 'desc' },
        select: { id: true, code: true, name: true },
      }),
    ]);
    await ghiNhatKy(this.prisma, {
      actorId: actor.id,
      action: 'VIEW_REGISTRATION',
      entity: 'Registration',
      entityId: id,
      ip,
    });
    return {
      ...registration,
      nationalId,
      duplicates,
      account,
      classes,
      next: trangThaiTiepTheo(found.status, actor.role),
    };
  }

  @Patch('registrations/:id/status')
  @HttpCode(204)
  async datTrangThai(
    @NguoiHienTai() actor: NguoiDangNhap,
    @Param('id', ParseIntPipe) id: number,
    @Body() { status, note }: DoiTrangThaiDto,
  ) {
    await this.prisma.$transaction(async (tx) => {
      const current = await tx.registration.findUnique({
        where: { id },
        select: { status: true },
      });
      if (!current) throw new NotFoundException('Không có hồ sơ này');
      if (!trangThaiTiepTheo(current.status, actor.role).includes(status))
        throw new BadRequestException('Không được chuyển sang trạng thái này');
      await this.chuyen(tx, id, current.status, status, actor.id, note);
    });
  }

  // Nguồn khách và lịch hẹn gọi lại; gửi trường nào sửa trường đó
  @Patch('registrations/:id/lead')
  @HttpCode(204)
  async datNguonKhach(
    @NguoiHienTai() actor: NguoiDangNhap,
    @Param('id', ParseIntPipe) id: number,
    @Body() { leadSource, nextCallbackAt }: NguonKhachDto,
    @Ip() ip: string,
  ) {
    await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.registration.updateMany({
        where: { id },
        data: { leadSource, nextCallbackAt },
      });
      if (!count) throw new NotFoundException('Không có hồ sơ này');
      await ghiNhatKy(tx, {
        actorId: actor.id,
        action: 'UPDATE_REGISTRATION_LEAD',
        entity: 'Registration',
        entityId: id,
        ip,
        after: { leadSource: leadSource ?? null, nextCallbackAt: nextCallbackAt?.toISOString() ?? null },
      });
    });
  }

  @Post('registrations/:id/notes')
  @HttpCode(204)
  async themGhiChu(
    @NguoiHienTai() actor: NguoiDangNhap,
    @Param('id', ParseIntPipe) id: number,
    @Body() { note }: GhiChuDto,
  ) {
    await this.prisma.$transaction(async (tx) => {
      const current = await tx.registration.findUnique({
        where: { id },
        select: { status: true },
      });
      if (!current) throw new NotFoundException('Không có hồ sơ này');
      await this.chuyen(tx, id, current.status, current.status, actor.id, note);
    });
  }

  // BR01: Admin tạo tài khoản sau khi duyệt. Mật khẩu chỉ trả về một lần.
  @VaiTro('ADMIN')
  @Post('registrations/:id/account')
  async taoTaiKhoan(
    @NguoiHienTai() actor: NguoiDangNhap,
    @Param('id', ParseIntPipe) id: number,
    @Body() { email }: TaiKhoanDto,
    @Ip() ip: string,
  ) {
    const registration = await this.prisma.registration.findUnique({
      where: { id },
      select: { status: true, fullName: true },
    });
    if (!registration) throw new NotFoundException('Không có hồ sơ này');
    if (registration.status !== 'APPROVED')
      throw new BadRequestException(
        'Chỉ tạo tài khoản cho hồ sơ đang ở trạng thái Đã duyệt',
      );
    const password = randomBytes(9).toString('base64url');
    const passwordHash = await bcrypt.hash(password, 12);
    try {
      await this.prisma.$transaction(async (tx) => {
        const user = await tx.user.create({
          data: {
            email,
            name: registration.fullName,
            role: 'STUDENT',
            passwordHash,
            studentProfile: { create: {} },
          },
          select: { id: true },
        });
        // Email trên hồ sơ là mối nối tới tài khoản khi ghi danh
        await tx.registration.update({ where: { id }, data: { email } });
        await ghiNhatKy(tx, {
          actorId: actor.id,
          action: 'CREATE_USER',
          entityId: user.id,
          ip,
          after: { role: 'STUDENT', registrationId: id },
        });
      });
    } catch (error) {
      if (trung(error))
        throw new ConflictException('Email này đã có tài khoản');
      throw error;
    }
    return { email, password };
  }

  @VaiTro('ADMIN')
  @Post('registrations/:id/enroll')
  @HttpCode(204)
  async ghiDanh(
    @NguoiHienTai() actor: NguoiDangNhap,
    @Param('id', ParseIntPipe) id: number,
    @Body() { classId }: GhiDanhDto,
  ) {
    await this.prisma.$transaction(async (tx) => {
      const registration = await tx.registration.findUnique({
        where: { id },
        select: { status: true, email: true, course: truongKhoaHoc },
      });
      if (!registration) throw new NotFoundException('Không có hồ sơ này');
      if (registration.status !== 'APPROVED')
        throw new BadRequestException(
          'Hồ sơ phải được duyệt trước khi xếp lớp',
        );
      const trainingClass = await tx.trainingClass.findFirst({
        where: {
          id: classId,
          licenseClassCode: registration.course.licenseClassCode,
        },
        select: { id: true },
      });
      if (!trainingClass)
        throw new BadRequestException('Lớp không đúng hạng của hồ sơ');
      const student = registration.email
        ? await tx.studentProfile.findFirst({
            where: {
              user: { email: registration.email, role: 'STUDENT' },
            },
            select: { id: true },
          })
        : null;
      if (!student)
        throw new BadRequestException('Tạo tài khoản học viên trước đã');
      await this.chuyen(tx, id, 'APPROVED', 'ASSIGNED', actor.id);
      await tx.enrollment.create({
        data: { studentId: student.id, registrationId: id, classId },
      });
    });
  }

  @Post('registrations/:id/email')
  @HttpCode(204)
  async guiLaiMail(@Param('id', ParseIntPipe) id: number) {
    const found = await this.prisma.registration.findUnique({
      where: { id },
      select: { email: true, fullName: true, code: true, course: truongKhoaHoc },
    });
    if (!found) throw new NotFoundException('Không có hồ sơ này');
    if (!found.email) throw new BadRequestException('Hồ sơ không có email');
    if (!daCauHinhMail())
      throw new ServiceUnavailableException('Máy chủ chưa cấu hình email');
    await guiMailDangKy({
      ...found,
      email: found.email,
      nhanKhoaHoc: nhanKhoaHoc(found.course),
    }).catch(() => {
      throw new ServiceUnavailableException('Không gửi được email');
    });
  }

  // Danh sách lớp cho trang quản lý lớp (trước đây chỉ có tạo lớp)
  @VaiTro('ADMIN')
  @Get('classes')
  lop() {
    return this.prisma.trainingClass.findMany({
      select: {
        id: true,
        code: true,
        name: true,
        licenseClassCode: true,
        startDate: true,
        _count: { select: { enrollments: true } },
      },
      orderBy: { id: 'desc' },
    });
  }

  @VaiTro('ADMIN')
  @Post('classes')
  @HttpCode(201)
  async taoLop(@Body() { startDate, ...body }: LopDto) {
    try {
      return await this.prisma.trainingClass.create({
        data: { ...body, startDate: new Date(startDate) },
        select: { id: true },
      });
    } catch (error) {
      if (trung(error)) throw new ConflictException('Mã lớp đã có');
      throw error;
    }
  }

  @VaiTro('ADMIN')
  @Put('classes/:id')
  @HttpCode(204)
  async suaLop(
    @Param('id', ParseIntPipe) id: number,
    @Body() { startDate, ...body }: LopDto,
  ) {
    try {
      // Lớp đã có học viên thì không đổi hạng
      const { count } = await this.prisma.trainingClass.updateMany({
        where: {
          id,
          OR: [
            { licenseClassCode: body.licenseClassCode },
            { enrollments: { none: {} } },
          ],
        },
        data: { ...body, startDate: new Date(startDate) },
      });
      if (!count)
        throw new ConflictException(
          'Không sửa được: lớp không tồn tại, hoặc đã có học viên nên không đổi hạng',
        );
    } catch (error) {
      if (trung(error)) throw new ConflictException('Mã lớp đã có');
      throw error;
    }
  }

  @VaiTro('ADMIN')
  @Delete('classes/:id')
  @HttpCode(204)
  async xoaLop(@Param('id', ParseIntPipe) id: number) {
    const { count } = await this.prisma.trainingClass.deleteMany({
      where: { id, enrollments: { none: {} }, theorySchedules: { none: {} } },
    });
    if (!count)
      throw new ConflictException(
        'Không xóa được: lớp không tồn tại, đã có học viên hoặc đã có lịch lý thuyết',
      );
  }

  @VaiTro('ADMIN')
  @Get('intakes')
  dot() {
    return this.prisma.intake.findMany({
      select: {
        id: true,
        licenseClassCode: true,
        startDate: true,
        capacity: true,
        status: true,
        _count: { select: { registrations: true } },
      },
      orderBy: { startDate: 'desc' },
      take: 100,
    });
  }

  @VaiTro('ADMIN')
  @Post('intakes')
  @HttpCode(201)
  async taoDot(@Body() { startDate, ...body }: DotDto) {
    try {
      return await this.prisma.intake.create({
        data: { ...body, startDate: new Date(startDate) },
        select: { id: true },
      });
    } catch (error) {
      if (trung(error))
        throw new ConflictException('Hạng này đã có đợt vào ngày đó');
      throw error;
    }
  }

  @VaiTro('ADMIN')
  @Put('intakes/:id')
  @HttpCode(204)
  async suaDot(
    @Param('id', ParseIntPipe) id: number,
    @Body() { startDate, ...body }: DotDto,
  ) {
    try {
      // Đợt đã có hồ sơ hoặc lớp thì không đổi hạng
      const { count } = await this.prisma.intake.updateMany({
        where: {
          id,
          OR: [
            { licenseClassCode: body.licenseClassCode },
            { registrations: { none: {} }, classes: { none: {} } },
          ],
        },
        data: { ...body, startDate: new Date(startDate) },
      });
      if (!count)
        throw new ConflictException(
          'Không sửa được: đợt không tồn tại, hoặc đã có hồ sơ nên không đổi hạng',
        );
    } catch (error) {
      if (trung(error))
        throw new ConflictException('Hạng này đã có đợt vào ngày đó');
      throw error;
    }
  }

  @Get('consultations')
  yeuCauTuVan() {
    // shortcut: 100 yêu cầu mới nhất, chưa xử lý xếp trước
    return this.prisma.consultation.findMany({
      orderBy: [{ handled: 'asc' }, { createdAt: 'desc' }],
      take: 100,
      select: {
        id: true,
        fullName: true,
        phone: true,
        licenseClassCode: true,
        message: true,
        handled: true,
        createdAt: true,
      },
    });
  }

  @Patch('consultations/:id')
  @HttpCode(204)
  async datDaXuLy(
    @Param('id', ParseIntPipe) id: number,
    @Body() { handled }: DaXuLyDto,
  ) {
    const { count } = await this.prisma.consultation.updateMany({
      where: { id },
      data: { handled },
    });
    if (!count) throw new NotFoundException('Không có yêu cầu này');
  }

  // Đổi trạng thái (hoặc thêm ghi chú khi from = to) và ghi lịch sử trong cùng transaction
  private async chuyen(
    tx: Prisma.TransactionClient,
    id: number,
    from: RegistrationStatus,
    to: RegistrationStatus,
    changedById: number,
    note?: string,
  ) {
    // Lọc theo trạng thái cũ: hai người bấm cùng lúc thì chỉ một người đổi được
    const { count } = await tx.registration.updateMany({
      where: { id, status: from },
      data: { status: to, note: note || undefined },
    });
    if (!count)
      throw new ConflictException('Hồ sơ vừa được người khác cập nhật');
    await tx.registrationLog.create({
      data: {
        registrationId: id,
        oldStatus: from,
        newStatus: to,
        changedById,
        note: note || null,
      },
    });
  }
}
