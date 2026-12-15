import { chupJson } from '../chup-json.js';
import {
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
} from '@nestjs/common';
import { Prisma, Transmission } from '@prisma/client';
import {
  IsBoolean,
  IsEmail,
  IsInt,
  IsOptional,
  IsString,
  IsUrl,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { ghiNhatKy } from '../nhat-ky.js';
import { type NguoiDangNhap, NguoiHienTai, VaiTro } from '../xac-thuc/xac-thuc.js';
import { PrismaService } from '../prisma/prisma.service.js';

const MAU_SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const THONG_BAO_SLUG = 'Đường dẫn chỉ gồm chữ thường không dấu, số và dấu gạch ngang';
const duongDanHttps = { protocols: ['https'], require_protocol: true };

class DanhMucDto {
  @Matches(MAU_SLUG, { message: THONG_BAO_SLUG })
  @MaxLength(100)
  slug!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(100)
  name!: string;
}

class SuaBaiVietDto {
  @IsOptional()
  @Matches(MAU_SLUG, { message: THONG_BAO_SLUG })
  @MaxLength(150)
  slug?: string;

  // Tiêu đề cũng là thẻ title SEO
  @IsOptional()
  @IsString()
  @MinLength(5)
  @MaxLength(120)
  title?: string;

  // Tóm tắt cũng là meta description
  @IsOptional()
  @IsString()
  @MinLength(20)
  @MaxLength(300)
  summary?: string;

  @IsOptional()
  @IsString()
  @MinLength(20)
  @MaxLength(50_000)
  content?: string;

  @IsOptional()
  @IsUrl(duongDanHttps, { message: 'Ảnh phải là đường dẫn https' })
  imageUrl?: string | null;

  @IsOptional()
  @IsInt()
  categoryId?: number;

  @IsOptional()
  @IsBoolean()
  published?: boolean;
}

class TaoBaiVietDto extends SuaBaiVietDto {
  @Matches(MAU_SLUG, { message: THONG_BAO_SLUG })
  @MaxLength(150)
  declare slug: string;

  @IsString()
  @MinLength(5)
  @MaxLength(120)
  declare title: string;

  @IsString()
  @MinLength(20)
  @MaxLength(300)
  declare summary: string;

  @IsString()
  @MinLength(20)
  @MaxLength(50_000)
  declare content: string;

  @IsInt()
  declare categoryId: number;
}

class SuaHoiDapDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  group?: string;

  @IsOptional()
  @IsString()
  @MinLength(5)
  @MaxLength(300)
  question?: string;

  @IsOptional()
  @IsString()
  @MinLength(5)
  @MaxLength(5_000)
  answer?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1000)
  order?: number;
}

class TaoHoiDapDto extends SuaHoiDapDto {
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  declare group: string;

  @IsString()
  @MinLength(5)
  @MaxLength(300)
  declare question: string;

  @IsString()
  @MinLength(5)
  @MaxLength(5_000)
  declare answer: string;
}

// Chỉ các khóa này sửa được trên web; khóa khác của bảng settings giữ nguyên
class CaiDatDto {
  @IsOptional()
  @Matches(/^(0|\+84)[0-9 .]{8,13}$/, { message: 'Hotline không hợp lệ' })
  hotline?: string;

  @IsOptional()
  @IsString()
  @MinLength(10)
  @MaxLength(300)
  address?: string;

  // Số điện thoại Zalo hoặc đường dẫn zalo.me
  @IsOptional()
  @Matches(/^((0|\+84)[0-9 .]{8,13}|duongDanHttps:\/\/zalo\.me\/\S+)$/, { message: 'Zalo là số điện thoại hoặc link duongDanHttps://zalo.me/...' })
  zalo?: string;

  @IsOptional()
  @IsEmail({}, { message: 'Email không hợp lệ' })
  email?: string;

  @IsOptional()
  @IsUrl(duongDanHttps, { message: 'Facebook phải là đường dẫn https' })
  facebook?: string;

  @IsOptional()
  @IsUrl(duongDanHttps, { message: 'Logo phải là đường dẫn duongDanHttps tới ảnh' })
  logo_url?: string;
}
export const CAI_DAT_SUA_DUOC = ['hotline', 'address', 'zalo', 'email', 'facebook', 'logo_url'] as const;

class MocDatDto {
  @IsInt()
  @Min(1)
  @Max(5000)
  minKm!: number;

  @IsInt()
  @Min(1)
  @Max(500)
  minHours!: number;

  @IsBoolean()
  requiresNight!: boolean;
}

const code = (error: unknown) =>
  error instanceof Prisma.PrismaClientKnownRequestError ? error.code : null;

const truongBaiViet = {
  id: true,
  slug: true,
  title: true,
  summary: true,
  imageUrl: true,
  publishedAt: true,
  updatedAt: true,
  category: { select: { id: true, name: true } },
} as const;

@VaiTro('ADMIN')
@Controller('api/admin/cms')
export class NoiDungController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('categories')
  danhMuc() {
    return this.prisma.category.findMany({
      orderBy: { name: 'asc' },
      include: { _count: { select: { posts: true } } },
    });
  }

  @Post('categories')
  taoDanhMuc(@NguoiHienTai() actor: NguoiDangNhap, @Body() dto: DanhMucDto, @Ip() ip: string) {
    return this.ghi('Category', 'CREATE_CATEGORY', actor, ip, chupJson(dto), (tx) => tx.category.create({ data: dto }));
  }

  @Patch('categories/:id')
  suaDanhMuc(
    @NguoiHienTai() actor: NguoiDangNhap,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: DanhMucDto,
    @Ip() ip: string,
  ) {
    return this.ghi('Category', 'UPDATE_CATEGORY', actor, ip, chupJson(dto), (tx) =>
      tx.category.update({ where: { id }, data: dto }),
    );
  }

  @Delete('categories/:id')
  @HttpCode(204)
  async xoaDanhMuc(@NguoiHienTai() actor: NguoiDangNhap, @Param('id', ParseIntPipe) id: number, @Ip() ip: string) {
    await this.ghi('Category', 'DELETE_CATEGORY', actor, ip, {}, (tx) => tx.category.delete({ where: { id } }));
  }

  // Có cả bài nháp (publishedAt = null)
  @Get('posts')
  baiViet() {
    return this.prisma.post.findMany({ orderBy: { updatedAt: 'desc' }, select: truongBaiViet });
  }

  @Get('posts/:id')
  async chiTietBaiViet(@Param('id', ParseIntPipe) id: number) {
    const found = await this.prisma.post.findUnique({ where: { id }, select: { ...truongBaiViet, content: true } });
    if (!found) throw new NotFoundException('Không có bài này');
    return found;
  }

  @Post('posts')
  taoBaiViet(@NguoiHienTai() actor: NguoiDangNhap, @Body() { published, ...dto }: TaoBaiVietDto, @Ip() ip: string) {
    return this.ghi('Post', 'CREATE_POST', actor, ip, { slug: dto.slug, title: dto.title, published: !!published }, (tx) =>
      tx.post.create({ data: { ...dto, publishedAt: published ? new Date() : null }, select: truongBaiViet }),
    );
  }

  @Patch('posts/:id')
  suaBaiViet(
    @NguoiHienTai() actor: NguoiDangNhap,
    @Param('id', ParseIntPipe) id: number,
    @Body() { published, ...dto }: SuaBaiVietDto,
    @Ip() ip: string,
  ) {
    return this.ghi('Post', 'UPDATE_POST', actor, ip, { fields: Object.keys(dto), ...(published === undefined ? {} : { published }) }, async (tx) => {
      // Đăng lại bài đã đăng thì giữ ngày đăng cũ
      const current = await tx.post.findUnique({ where: { id }, select: { publishedAt: true } });
      if (!current) throw new NotFoundException('Không có bài này');
      const publishedAt = published === undefined ? undefined : published ? (current.publishedAt ?? new Date()) : null;
      return tx.post.update({ where: { id }, data: { ...dto, publishedAt }, select: truongBaiViet });
    });
  }

  @Delete('posts/:id')
  @HttpCode(204)
  async xoaBaiViet(@NguoiHienTai() actor: NguoiDangNhap, @Param('id', ParseIntPipe) id: number, @Ip() ip: string) {
    await this.ghi('Post', 'DELETE_POST', actor, ip, {}, (tx) => tx.post.delete({ where: { id }, select: { id: true } }));
  }

  @Get('faqs')
  hoiDap() {
    return this.prisma.faq.findMany({ orderBy: [{ group: 'asc' }, { order: 'asc' }] });
  }

  @Post('faqs')
  taoHoiDap(@NguoiHienTai() actor: NguoiDangNhap, @Body() dto: TaoHoiDapDto, @Ip() ip: string) {
    return this.ghi('Faq', 'CREATE_FAQ', actor, ip, { group: dto.group, question: dto.question }, (tx) =>
      tx.faq.create({ data: dto }),
    );
  }

  @Patch('faqs/:id')
  suaHoiDap(
    @NguoiHienTai() actor: NguoiDangNhap,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: SuaHoiDapDto,
    @Ip() ip: string,
  ) {
    return this.ghi('Faq', 'UPDATE_FAQ', actor, ip, { fields: Object.keys(dto) }, (tx) =>
      tx.faq.update({ where: { id }, data: dto }),
    );
  }

  @Delete('faqs/:id')
  @HttpCode(204)
  async xoaHoiDap(@NguoiHienTai() actor: NguoiDangNhap, @Param('id', ParseIntPipe) id: number, @Ip() ip: string) {
    await this.ghi('Faq', 'DELETE_FAQ', actor, ip, {}, (tx) => tx.faq.delete({ where: { id } }));
  }

  @Get('settings')
  async caiDat() {
    const rows = await this.prisma.setting.findMany({ where: { key: { in: [...CAI_DAT_SUA_DUOC] } } });
    return Object.fromEntries(CAI_DAT_SUA_DUOC.map((key) => [key, rows.find((r) => r.key === key)?.value ?? '']));
  }

  // Gửi khóa nào thì sửa khóa đó; chuỗi rỗng không hợp lệ (muốn ẩn thì để nguyên giá trị cũ)
  @Put('settings')
  async luuCaiDat(@NguoiHienTai() actor: NguoiDangNhap, @Body() dto: CaiDatDto, @Ip() ip: string) {
    const entries = CAI_DAT_SUA_DUOC.flatMap((key) => {
      const value = dto[key];
      return value === undefined ? [] : [[key, value.trim()] as const];
    });
    await this.prisma.$transaction(async (tx) => {
      const before = await tx.setting.findMany({ where: { key: { in: entries.map(([k]) => k) } } });
      for (const [key, value] of entries)
        await tx.setting.upsert({ where: { key }, update: { value }, create: { key, value } });
      await ghiNhatKy(tx, {
        actorId: actor.id,
        action: 'UPDATE_SETTINGS',
        entity: 'Setting',
        entityId: entries.map(([k]) => k).join(','),
        ip,
        after: { before: Object.fromEntries(before.map((r) => [r.key, r.value])), after: Object.fromEntries(entries) },
      });
    });
    return this.caiDat();
  }

  // BR08: mốc DAT lưu trong database, Admin sửa trên web (mốc đã khớp Thông tư 17/2026/TT-BXD)
  @Get('dat-requirements')
  mocDat() {
    return this.prisma.datRequirement.findMany({ orderBy: [{ licenseClassCode: 'asc' }, { transmission: 'asc' }] });
  }

  @Put('dat-requirements/:code/:transmission')
  async luuMocDat(
    @NguoiHienTai() actor: NguoiDangNhap,
    @Param('code') licenseClassCode: string,
    @Param('transmission') transmission: string,
    @Body() dto: MocDatDto,
    @Ip() ip: string,
  ) {
    if (!Object.values(Transmission).includes(transmission as Transmission)) throw new NotFoundException();
    const where = {
      licenseClassCode_transmission: { licenseClassCode, transmission: transmission as Transmission },
    };
    return this.prisma.$transaction(async (tx) => {
      const before = await tx.datRequirement.findUnique({ where });
      if (!before) throw new NotFoundException('Không có mốc DAT cho hạng và loại số này');
      const row = await tx.datRequirement.update({ where, data: Object.assign({}, dto) });
      await ghiNhatKy(tx, {
        actorId: actor.id,
        action: 'UPDATE_DAT_REQUIREMENT',
        entity: 'DatRequirement',
        entityId: `${licenseClassCode}:${transmission}`,
        ip,
        after: {
          before: { minKm: before.minKm, minHours: before.minHours, requiresNight: before.requiresNight },
          after: chupJson(dto),
        },
      });
      return row;
    });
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
      if (code(error) === 'P2002') throw new ConflictException('Đường dẫn (slug) đã được dùng');
      if (code(error) === 'P2003') throw new ConflictException('Danh mục đang có bài viết hoặc không tồn tại');
      if (code(error) === 'P2025') throw new NotFoundException('Không có bản ghi này');
      throw error;
    }
  }
}

