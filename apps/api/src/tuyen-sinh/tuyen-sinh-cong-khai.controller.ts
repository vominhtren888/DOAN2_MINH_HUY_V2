import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  HttpCode,
  Logger,
  NotFoundException,
  Post,
  UseGuards,
} from '@nestjs/common';
import { Prisma, type Transmission } from '@prisma/client';
import { SkipThrottle, Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { Transform, Type } from 'class-transformer';
import {
  Equals,
  IsEmail,
  IsIn,
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  Length,
  Matches,
  MaxLength,
} from 'class-validator';
import { Public } from '../xac-thuc/xac-thuc.js';
import { NormalizedEmail } from '../xac-thuc/dto.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { nhanKhoaHoc, daCauHinhMail, guiMailDangKy } from './mail.js';
import { maHoaCccd, bamCccd } from './cccd.js';
import { duTuoi, maDangKy, today } from './quy-tac.js';
import { BaoVeTurnstile } from './turnstile.guard.js';

// Dự án chỉ đào tạo hạng B và C1
const HANG_BANG = ['B', 'C1'];

const CatKhoangTrang = () =>
  Transform(({ value }) => (typeof value === 'string' ? value.trim() : value));
const SoDienThoai = () =>
  Matches(/^0\d{9}$/, {
    message: 'Số điện thoại gồm 10 chữ số, bắt đầu bằng 0',
  });
// Tên được chèn vào email xác nhận: chỉ cho chữ, để form không thành công cụ gửi thư rác
const HoTen =
  () =>
  (target: object, key: string): void => {
    Matches(/^[\p{L}\p{M}' .-]{2,100}$/u, {
      message: 'Họ tên chỉ gồm chữ cái, từ 2 đến 100 ký tự',
    })(target, key);
    CatKhoangTrang()(target, key);
  };
const DongY = () =>
  Equals(true, { message: 'Bạn cần đồng ý cho xử lý dữ liệu cá nhân' });

export class TuVanDto {
  @HoTen()
  fullName!: string;

  @SoDienThoai()
  phone!: string;

  @IsOptional()
  @IsIn(HANG_BANG, { message: 'Chỉ nhận hạng B và C1' })
  licenseClassCode?: string;

  @IsOptional()
  @CatKhoangTrang()
  @IsString()
  @MaxLength(500)
  message?: string;

  @DongY()
  consent!: boolean;
}

export class DangKyDto {
  @HoTen()
  fullName!: string;

  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'Ngày sinh không hợp lệ' })
  @IsISO8601({ strict: true }, { message: 'Ngày sinh không hợp lệ' })
  birthDate!: string;

  @SoDienThoai()
  phone!: string;

  @IsOptional()
  @NormalizedEmail()
  @IsEmail({}, { message: 'Email không hợp lệ' })
  email?: string;

  @Matches(/^\d{12}$/, { message: 'Số CCCD gồm 12 chữ số' })
  nationalId!: string;

  @CatKhoangTrang()
  @IsString()
  @Length(5, 200, { message: 'Địa chỉ từ 5 đến 200 ký tự' })
  address!: string;

  @IsOptional()
  @CatKhoangTrang()
  @IsString()
  @MaxLength(50)
  currentLicense?: string;

  @IsIn(HANG_BANG, { message: 'Chỉ nhận hạng B và C1' })
  licenseClassCode!: string;

  @IsIn(['MANUAL', 'AUTO'], { message: 'Chọn số sàn hoặc số tự động' })
  transmission!: Transmission;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  intakeId?: number;

  @DongY()
  consent!: boolean;
}

export class TraCuuDto {
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  )
  @Matches(/^MH[A-Z0-9]{8}$/, { message: 'Mã đăng ký không đúng định dạng' })
  code!: string;

  @SoDienThoai()
  phone!: string;
}

// Form công khai: 5 lần/phút mỗi IP. Bộ đếm "account" là của đăng nhập, không dùng ở đây.
@Public()
@SkipThrottle({ account: true })
@Throttle({ ip: { ttl: 60_000, limit: 5 } })
@Controller('api/public')
export class TuyenSinhCongKhaiController {
  private readonly logger = new Logger('Admissions');

  constructor(private readonly prisma: PrismaService) {}

  @Post('consultations')
  @UseGuards(ThrottlerGuard, BaoVeTurnstile)
  async tuVan(@Body() body: TuVanDto) {
    const { fullName, phone, licenseClassCode, message } = body;
    await this.prisma.consultation.create({
      data: {
        fullName,
        phone,
        licenseClassCode,
        message,
        consentAt: new Date(),
      },
    });
    return { ok: true };
  }

  @Post('registrations')
  @UseGuards(ThrottlerGuard, BaoVeTurnstile)
  async dangKy(@Body() body: DangKyDto) {
    const course = await this.prisma.course.findUnique({
      where: {
        licenseClassCode_transmission: {
          licenseClassCode: body.licenseClassCode,
          transmission: body.transmission,
        },
      },
      include: {
        licenseClass: true,
        installments: { orderBy: { order: 'asc' } },
      },
    });
    if (!course) throw new BadRequestException('Chưa mở khóa học này');
    let start = today();
    if (body.intakeId) {
      const intake = await this.prisma.intake.findFirst({
        where: {
          id: body.intakeId,
          status: 'OPEN',
          startDate: { gte: start },
          licenseClassCode: body.licenseClassCode,
        },
      });
      if (!intake)
        throw new BadRequestException('Đợt khai giảng này không còn nhận');
      start = intake.startDate;
    }
    const birthDate = new Date(body.birthDate);
    const { minAge } = course.licenseClass;
    if (birthDate.getUTCFullYear() < 1900 || birthDate > today())
      throw new BadRequestException('Ngày sinh không hợp lệ');
    if (!duTuoi(birthDate, minAge, start))
      throw new BadRequestException(`Học viên phải đủ ${minAge} tuổi khi thi`);

    const code = maDangKy();
    try {
      await this.prisma.registration.create({
        data: {
          code,
          fullName: body.fullName,
          birthDate,
          phone: body.phone,
          email: body.email,
          nationalIdEnc: maHoaCccd(body.nationalId),
          nationalIdHash: bamCccd(body.nationalId),
          address: body.address,
          currentLicense: body.currentLicense,
          consentAt: new Date(),
          feeSchedule: course.installments.length
            ? course.installments.map((i) => i.amount)
            : [course.tuition],
          courseId: course.id,
          intakeId: body.intakeId,
          leadSource: 'WEB',
        },
      });
    } catch (error) {
      // registrations_one_active. Thông báo chung: không xác nhận ai đã đăng ký
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      )
        throw new ConflictException(
          'Không tạo thêm được hồ sơ với thông tin này. Vui lòng gọi trung tâm.',
        );
      throw error;
    }

    const emailQueued = Boolean(body.email) && daCauHinhMail();
    if (emailQueued)
      // Không chờ SMTP; gửi lỗi thì nhân viên gửi lại ở trang quản trị
      void guiMailDangKy({
        email: body.email!,
        fullName: body.fullName,
        code,
        nhanKhoaHoc: nhanKhoaHoc(course),
      }).catch(() => this.logger.warn(`Không gửi được email xác nhận ${code}`));
    return { code, emailQueued };
  }

  // POST để mã và số điện thoại không nằm trên URL
  @Post('lookup')
  @HttpCode(200)
  @UseGuards(ThrottlerGuard)
  async traCuu(@Body() { code, phone }: TraCuuDto) {
    const found = await this.prisma.registration.findFirst({
      where: { code, phone },
      select: {
        code: true,
        status: true,
        createdAt: true,
        course: { select: { licenseClassCode: true, transmission: true } },
      },
    });
    if (!found)
      throw new NotFoundException(
        'Không tìm thấy hồ sơ khớp mã và số điện thoại',
      );
    return found;
  }
}
