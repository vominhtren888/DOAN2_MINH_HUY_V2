import { chupJson } from '../chup-json.js';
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
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { DatSource, DatVerification, Prisma } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { ghiNhatKy } from '../nhat-ky.js';
import { type NguoiDangNhap, NguoiHienTai, VaiTro } from '../xac-thuc/xac-thuc.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  kiemTraGiaTri,
  type DongDat,
  type DongNguonDat,
  type GiaTriDat,
  dedupKey,
  boChuyenDoiFile,
  chuanHoaDong,
  docThoiGian,
  type LoiDong,
} from './logic-dat.js';

class SuaNguonDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  name?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}

class TaoNguonDto extends SuaNguonDto {
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  declare name: string;
}

class SuaThietBiDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  code?: string;

  @IsOptional()
  @IsInt()
  vehicleId?: number | null; // null = tháo khỏi xe

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

class TaoThietBiDto extends SuaThietBiDto {
  @IsInt()
  providerId!: number;

  @IsString()
  @MinLength(1)
  @MaxLength(100)
  declare code: string;
}

class NhapFileDto {
  @Type(() => Number)
  @IsInt()
  providerId!: number;
}

class NhapTayDto {
  @IsInt()
  enrollmentId!: number;

  @IsOptional()
  @IsInt()
  vehicleId?: number;

  @IsString()
  startedAt!: string; // không ghi múi giờ thì hiểu là giờ Việt Nam

  @IsString()
  endedAt!: string;

  @IsNumber()
  @Min(0)
  distanceKm!: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  durationMinutes?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  nightMinutes?: number;

  // Số liệu lấy từ đâu (sổ theo dõi, màn hình thiết bị...), để người xác minh đối chiếu
  @IsString()
  @MinLength(3)
  @MaxLength(500)
  origin!: string;
}

class LocPhien {
  @IsOptional()
  @IsEnum(DatSource)
  source?: DatSource;

  @IsOptional()
  @IsEnum(DatVerification)
  verification?: DatVerification;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  enrollmentId?: number;
}

class HieuChinhDto {
  @IsString()
  @MinLength(5)
  @MaxLength(500)
  reason!: string;

  @IsOptional()
  @IsInt()
  enrollmentId?: number;

  @IsOptional()
  @IsInt()
  vehicleId?: number | null;

  @IsOptional()
  @IsNumber()
  @Min(0)
  distanceKm?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  durationMinutes?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  nightMinutes?: number | null;

  @IsOptional()
  @IsEnum(DatVerification)
  verification?: DatVerification;
}

type FileDatTaiLen = { originalname: string; buffer: Buffer };
type DaDoiChieu = DongDat & {
  enrollmentId: number;
  studentName: string;
  vehicleId: number | null;
  deviceId: number | null;
  dedupKey: string;
  duplicate: 'FILE' | 'DATABASE' | null;
};

const TRUONG_SUA_DUOC = [
  'enrollmentId',
  'vehicleId',
  'distanceMeters',
  'durationSeconds',
  'nightSeconds',
  'verification',
] as const;

const code = (error: unknown) =>
  error instanceof Prisma.PrismaClientKnownRequestError ? error.code : null;

const taiLen = FileInterceptor('file', { limits: { fileSize: 5 * 1024 * 1024 } });

@VaiTro('ADMIN')
@Controller('api/admin/dat')
export class QuanTriDatController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('providers')
  nguon() {
    return this.prisma.datProvider.findMany({
      orderBy: [{ isActive: 'desc' }, { name: 'asc' }],
      include: { _count: { select: { devices: true } } },
    });
  }

  @Post('providers')
  taoNguon(@NguoiHienTai() actor: NguoiDangNhap, @Body() dto: TaoNguonDto, @Ip() ip: string) {
    return this.ghi('DatProvider', 'CREATE_DAT_PROVIDER', actor, ip, chupJson(dto), (tx) =>
      tx.datProvider.create({ data: dto }),
    );
  }

  @Patch('providers/:id')
  suaNguon(
    @NguoiHienTai() actor: NguoiDangNhap,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: SuaNguonDto,
    @Ip() ip: string,
  ) {
    return this.ghi('DatProvider', 'UPDATE_DAT_PROVIDER', actor, ip, chupJson(dto), (tx) =>
      tx.datProvider.update({ where: { id }, data: dto }),
    );
  }

  // Nguồn đã có thiết bị hoặc lần nhập thì không xóa được: đặt isActive = false
  @Delete('providers/:id')
  @HttpCode(204)
  async xoaNguon(@NguoiHienTai() actor: NguoiDangNhap, @Param('id', ParseIntPipe) id: number, @Ip() ip: string) {
    await this.ghi('DatProvider', 'DELETE_DAT_PROVIDER', actor, ip, {}, (tx) =>
      tx.datProvider.delete({ where: { id } }),
    );
  }

  @Get('devices')
  thietBi() {
    return this.prisma.datDevice.findMany({
      orderBy: [{ isActive: 'desc' }, { code: 'asc' }],
      include: { provider: { select: { name: true } }, vehicle: { select: { plate: true } } },
    });
  }

  @Post('devices')
  taoThietBi(@NguoiHienTai() actor: NguoiDangNhap, @Body() dto: TaoThietBiDto, @Ip() ip: string) {
    return this.ghi('DatDevice', 'CREATE_DAT_DEVICE', actor, ip, chupJson(dto), (tx) =>
      tx.datDevice.create({ data: dto }),
    );
  }

  @Patch('devices/:id')
  suaThietBi(
    @NguoiHienTai() actor: NguoiDangNhap,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: SuaThietBiDto,
    @Ip() ip: string,
  ) {
    return this.ghi('DatDevice', 'UPDATE_DAT_DEVICE', actor, ip, chupJson(dto), (tx) =>
      tx.datDevice.update({ where: { id }, data: dto }),
    );
  }

  @Delete('devices/:id')
  @HttpCode(204)
  async xoaThietBi(@NguoiHienTai() actor: NguoiDangNhap, @Param('id', ParseIntPipe) id: number, @Ip() ip: string) {
    await this.ghi('DatDevice', 'DELETE_DAT_DEVICE', actor, ip, {}, (tx) =>
      tx.datDevice.delete({ where: { id } }),
    );
  }

  @Get('imports')
  lichSuNhap() {
    return this.prisma.datImportJob.findMany({
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: { provider: { select: { name: true } }, createdBy: { select: { name: true } } },
    });
  }

  // Chỉ đọc và kiểm tra, không ghi gì
  @Post('imports/preview')
  @HttpCode(200)
  @UseInterceptors(taiLen)
  async xemTruoc(@UploadedFile() file: FileDatTaiLen | undefined, @Body() dto: NhapFileDto) {
    const { source, matched, errors } = await this.docFile(file, dto.providerId);
    return {
      totalRows: source.length,
      readyRows: matched.filter((m) => !m.duplicate).length,
      duplicateRows: matched.filter((m) => m.duplicate).length,
      errors,
      // Không trả lại nội dung dòng gốc (có email học viên)
      rows: matched.map((m) => ({
        line: m.line,
        externalRef: m.externalRef,
        enrollmentId: m.enrollmentId,
        studentName: m.studentName,
        vehicleId: m.vehicleId,
        deviceId: m.deviceId,
        startedAt: m.startedAt,
        endedAt: m.endedAt,
        distanceMeters: m.distanceMeters,
        durationSeconds: m.durationSeconds,
        nightSeconds: m.nightSeconds,
        duplicate: m.duplicate,
      })),
    };
  }

  // Gửi lại đúng file đã xem trước. Dòng đã có (theo dedupKey) bị bỏ qua nên gửi lại nhiều lần vẫn an toàn.
  @Post('imports/commit')
  @UseInterceptors(taiLen)
  async xacNhanNhap(
    @NguoiHienTai() actor: NguoiDangNhap,
    @UploadedFile() file: FileDatTaiLen | undefined,
    @Body() dto: NhapFileDto,
    @Ip() ip: string,
  ) {
    const { source, matched, errors } = await this.docFile(file, dto.providerId);
    const fresh = matched.filter((m) => !m.duplicate);
    return this.prisma.$transaction(
      async (tx) => {
        const job = await tx.datImportJob.create({
          data: {
            source: 'FILE',
            providerId: dto.providerId,
            fileName: file!.originalname.slice(0, 200),
            totalRows: source.length,
            createdById: actor.id,
          },
        });
        // skipDuplicates: hai lần nhập chạy song song cũng không tạo bản ghi trùng
        const raws = await tx.datRawRecord.createManyAndReturn({
          data: fresh.map((m) => ({
            importJobId: job.id,
            externalRef: m.externalRef,
            dedupKey: m.dedupKey,
            payload: m.payload,
          })),
          skipDuplicates: true,
          select: { id: true, dedupKey: true },
        });
        const rawId = new Map(raws.map((r) => [r.dedupKey, r.id]));
        await tx.datSession.createMany({
          data: fresh
            .filter((m) => rawId.has(m.dedupKey))
            .map((m) => ({
              rawRecordId: rawId.get(m.dedupKey)!,
              source: 'FILE' as const,
              enrollmentId: m.enrollmentId,
              vehicleId: m.vehicleId,
              deviceId: m.deviceId,
              startedAt: m.startedAt,
              endedAt: m.endedAt,
              distanceMeters: m.distanceMeters,
              durationSeconds: m.durationSeconds,
              nightSeconds: m.nightSeconds,
            })),
        });
        const result = {
          status: !errors.length ? 'COMPLETED' : raws.length ? 'PARTIAL' : 'FAILED',
          importedRows: raws.length,
          duplicateRows: matched.length - raws.length,
          errorRows: errors.length,
        } as const;
        const saved = await tx.datImportJob.update({
          where: { id: job.id },
          data: { ...result, errors: errors.length ? errors : undefined, finishedAt: new Date() },
        });
        await ghiNhatKy(tx, {
          actorId: actor.id,
          action: 'IMPORT_DAT_FILE',
          entity: 'DatImportJob',
          entityId: job.id,
          ip,
          after: { providerId: dto.providerId, fileName: saved.fileName, ...result },
        });
        return saved;
      },
      { timeout: 30_000 },
    );
  }

  // shortcut: chỉ trả 300 phiên mới nhất; cần phân trang khi dữ liệu nhiều
  @Get('sessions')
  phien(@Query() q: LocPhien) {
    return this.prisma.datSession.findMany({
      where: { source: q.source, verification: q.verification, enrollmentId: q.enrollmentId },
      orderBy: { startedAt: 'desc' },
      take: 300,
      select: {
        id: true,
        source: true,
        verification: true,
        startedAt: true,
        endedAt: true,
        distanceMeters: true,
        durationSeconds: true,
        nightSeconds: true,
        verifiedAt: true,
        enrollment: { select: { id: true, student: { select: { user: { select: { name: true } } } } } },
        vehicle: { select: { plate: true } },
        verifiedBy: { select: { name: true } },
        rawRecord: { select: { importJob: { select: { id: true, fileName: true, createdBy: { select: { name: true } } } } } },
        _count: { select: { adjustments: true } },
      },
    });
  }

  // Nhập tay: nguồn MANUAL, chưa xác minh, không tính vào tiến độ DAT chính thức
  @Post('sessions/manual')
  async nhapTay(@NguoiHienTai() actor: NguoiDangNhap, @Body() dto: NhapTayDto, @Ip() ip: string) {
    const startedAt = docThoiGian(dto.startedAt);
    const endedAt = docThoiGian(dto.endedAt);
    if (!startedAt || !endedAt) throw new BadRequestException('Thời gian phải dạng YYYY-MM-DDTHH:mm');
    const values: GiaTriDat = {
      startedAt,
      endedAt,
      distanceMeters: Math.round(dto.distanceKm * 1000),
      durationSeconds:
        dto.durationMinutes === undefined
          ? Math.round((endedAt.getTime() - startedAt.getTime()) / 1000)
          : Math.round(dto.durationMinutes * 60),
      nightSeconds: dto.nightMinutes === undefined ? null : Math.round(dto.nightMinutes * 60),
    };
    const problem = kiemTraGiaTri(values);
    if (problem) throw new BadRequestException(problem);
    if (!(await this.prisma.enrollment.findUnique({ where: { id: dto.enrollmentId }, select: { id: true } })))
      throw new NotFoundException('Không có ghi danh này');
    try {
      return await this.prisma.$transaction(async (tx) => {
        const job = await tx.datImportJob.create({
          data: {
            source: 'MANUAL',
            status: 'COMPLETED',
            totalRows: 1,
            importedRows: 1,
            createdById: actor.id,
            finishedAt: new Date(),
          },
        });
        const raw = await tx.datRawRecord.create({
          data: {
            importJobId: job.id,
            dedupKey: dedupKey('MANUAL', null, dto.enrollmentId, values),
            payload: chupJson(Object.assign({}, dto, { enteredById: actor.id })),
          },
        });
        const session = await tx.datSession.create({
          data: {
            rawRecordId: raw.id,
            source: 'MANUAL',
            enrollmentId: dto.enrollmentId,
            vehicleId: dto.vehicleId ?? null,
            ...values,
          },
        });
        await ghiNhatKy(tx, {
          actorId: actor.id,
          action: 'CREATE_DAT_MANUAL',
          entity: 'DatSession',
          entityId: session.id,
          ip,
          after: { enrollmentId: dto.enrollmentId, origin: dto.origin, distanceMeters: values.distanceMeters },
        });
        return session;
      });
    } catch (error) {
      if (code(error) === 'P2002') throw new ConflictException('Phiên này đã được nhập');
      if (code(error) === 'P2003') throw new BadRequestException('Không có xe này');
      throw error;
    }
  }

  // Sửa giá trị đã xử lý ở dat_sessions; dat_raw_records giữ nguyên. Mỗi lần sửa có log điều chỉnh và ghiNhatKy.
  @Patch('sessions/:id')
  async hieuChinh(
    @NguoiHienTai() actor: NguoiDangNhap,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: HieuChinhDto,
    @Ip() ip: string,
  ) {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const current = await tx.datSession.findUnique({ where: { id } });
        if (!current) throw new NotFoundException('Không có phiên DAT này');
        const next = {
          enrollmentId: dto.enrollmentId ?? current.enrollmentId,
          vehicleId: dto.vehicleId !== undefined ? dto.vehicleId : current.vehicleId,
          distanceMeters: dto.distanceKm !== undefined ? Math.round(dto.distanceKm * 1000) : current.distanceMeters,
          durationSeconds:
            dto.durationMinutes !== undefined ? Math.round(dto.durationMinutes * 60) : current.durationSeconds,
          nightSeconds:
            dto.nightMinutes === undefined
              ? current.nightSeconds
              : dto.nightMinutes === null
                ? null
                : Math.round(dto.nightMinutes * 60),
          verification: dto.verification ?? current.verification,
        };
        const changed = TRUONG_SUA_DUOC.filter((key) => next[key] !== current[key]);
        if (!changed.length) throw new BadRequestException('Không có thay đổi');
        const problem = kiemTraGiaTri({ ...current, ...next });
        if (problem) throw new BadRequestException(problem);
        const before = Object.fromEntries(changed.map((k) => [k, current[k]]));
        const after = Object.fromEntries(changed.map((k) => [k, next[k]]));
        const verified = !changed.includes('verification')
          ? {}
          : next.verification === 'VERIFIED'
            ? { verifiedById: actor.id, verifiedAt: new Date() }
            : { verifiedById: null, verifiedAt: null };
        // Chỉ sửa nếu chưa ai sửa từ lúc đọc, để log "trước" luôn đúng
        const { count } = await tx.datSession.updateMany({
          where: { id, updatedAt: current.updatedAt },
          data: { ...after, ...verified },
        });
        if (!count) throw new ConflictException('Phiên vừa được sửa, hãy tải lại rồi thử lại');
        await tx.datAdjustmentLog.create({
          data: { sessionId: id, createdById: actor.id, reason: dto.reason, before, after },
        });
        await ghiNhatKy(tx, {
          actorId: actor.id,
          action: 'ADJUST_DAT_SESSION',
          entity: 'DatSession',
          entityId: id,
          ip,
          after: { reason: dto.reason, before, after },
        });
        return { id, ...next };
      });
    } catch (error) {
      if (code(error) === 'P2003') throw new BadRequestException('Ghi danh hoặc xe không tồn tại');
      if (String(error).includes('dat_sessions_verified_overlap'))
        throw new ConflictException('Trùng giờ với một phiên đã xác minh của học viên này');
      throw error;
    }
  }

  private async docFile(file: FileDatTaiLen | undefined, providerId: number) {
    if (!file) throw new BadRequestException('Chưa chọn file');
    const provider = await this.prisma.datProvider.findUnique({ where: { id: providerId } });
    if (!provider?.isActive) throw new BadRequestException('Nguồn DAT không có hoặc đã ngừng');
    const source = await boChuyenDoiFile.read({ fileName: file.originalname, buffer: file.buffer });
    return { source, ...(await this.doiChieu(providerId, source)) };
  }

  // Đối chiếu học viên, xe, thiết bị và đánh dấu dòng trùng. Thiếu khóa đối chiếu thì báo lỗi, không đoán.
  private async doiChieu(providerId: number, source: DongNguonDat[]) {
    const errors: LoiDong[] = [];
    const rows: DongDat[] = [];
    for (const r of source) {
      const n = chuanHoaDong(r);
      if ('message' in n) errors.push(n);
      else rows.push(n);
    }
    const pick = <T>(f: (r: DongDat) => T | null) => [...new Set(rows.map(f).filter((x): x is T => x !== null))];
    const [enrollments, vehicles, devices] = await Promise.all([
      this.prisma.enrollment.findMany({
        where: {
          OR: [
            { id: { in: pick((r) => r.enrollmentId) } },
            { student: { user: { email: { in: pick((r) => r.email) } } } },
          ],
        },
        select: { id: true, student: { select: { user: { select: { email: true, name: true } } } } },
      }),
      this.prisma.vehicle.findMany({ where: { plate: { in: pick((r) => r.plate) } }, select: { id: true, plate: true } }),
      this.prisma.datDevice.findMany({
        where: { providerId, code: { in: pick((r) => r.deviceCode) } },
        select: { id: true, code: true },
      }),
    ]);
    const matched: DaDoiChieu[] = [];
    for (const row of rows) {
      const found = enrollments.filter((e) =>
        row.enrollmentId !== null ? e.id === row.enrollmentId : e.student.user.email.toLowerCase() === row.email,
      );
      const enrollment = found.length === 1 ? found[0] : undefined;
      const vehicle = vehicles.find((v) => v.plate === row.plate);
      const device = devices.find((d) => d.code === row.deviceCode);
      const message = !enrollment
        ? found.length
          ? 'Học viên có nhiều ghi danh, cần cột ma_ghi_danh'
          : 'Không tìm thấy ghi danh hoặc học viên'
        : row.email && enrollment.student.user.email.toLowerCase() !== row.email
          ? 'Email không khớp mã ghi danh'
          : row.plate && !vehicle
            ? 'Không có xe biển số này'
            : row.deviceCode && !device
              ? 'Thiết bị không thuộc nguồn đã chọn'
              : null;
      if (message || !enrollment) {
        errors.push({ line: row.line, message: message! });
        continue;
      }
      matched.push({
        ...row,
        enrollmentId: enrollment.id,
        studentName: enrollment.student.user.name,
        // Không suy ra xe từ thiết bị: thiết bị có thể đã chuyển xe sau phiên này
        vehicleId: vehicle?.id ?? null,
        deviceId: device?.id ?? null,
        dedupKey: dedupKey(String(providerId), row.externalRef, enrollment.id, row),
        duplicate: null,
      });
    }
    const existing = new Set(
      (
        await this.prisma.datRawRecord.findMany({
          where: { dedupKey: { in: matched.map((m) => m.dedupKey) } },
          select: { dedupKey: true },
        })
      ).map((r) => r.dedupKey),
    );
    const seen = new Set<string>();
    for (const m of matched) {
      m.duplicate = existing.has(m.dedupKey) ? 'DATABASE' : seen.has(m.dedupKey) ? 'FILE' : null;
      seen.add(m.dedupKey);
    }
    errors.sort((a, b) => a.line - b.line);
    return { matched, errors };
  }

  private async ghi<T>(
    entity: string,
    action: string,
    actor: NguoiDangNhap,
    ip: string,
    after: Prisma.InputJsonObject,
    run: (tx: Prisma.TransactionClient) => Promise<T & { id: number }>,
  ) {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const row = await run(tx);
        await ghiNhatKy(tx, { actorId: actor.id, action, entity, entityId: row.id, ip, after });
        return row;
      });
    } catch (error) {
      if (code(error) === 'P2002') throw new ConflictException('Tên hoặc mã đã có');
      if (code(error) === 'P2003')
        throw new ConflictException('Dữ liệu đang được dùng hoặc liên kết không tồn tại; hãy chuyển sang ngừng sử dụng');
      if (code(error) === 'P2025') throw new NotFoundException('Không có bản ghi này');
      throw error;
    }
  }
}
