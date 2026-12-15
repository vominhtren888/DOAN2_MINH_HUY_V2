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
} from '@nestjs/common';
import { Prisma, ResourceType } from '@prisma/client';
import { xoaNhoDanhMucBaiHoc } from '../hoc-vien/danh-muc-bai-hoc.js';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { ghiNhatKy } from '../nhat-ky.js';
import { type NguoiDangNhap, NguoiHienTai, VaiTro } from '../xac-thuc/xac-thuc.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { HANG_THI, docNhap, shuffle } from './logic-de-thi.js';
import { truongDongLuotThi, xemLuotThi } from './de-thi.controller.js';
import { truongCauHinh, DeThiService } from './de-thi.service.js';

class DapAnDto {
  @IsOptional()
  @IsInt()
  id?: number;

  @IsString()
  @IsNotEmpty({ message: 'Đáp án không được trống' })
  @MaxLength(1000)
  content!: string;

  @IsBoolean()
  isCorrect!: boolean;
}

class CauHoiDto {
  @IsString()
  @IsNotEmpty({ message: 'Chưa nhập nội dung câu hỏi' })
  @MaxLength(4000)
  content!: string;

  @IsOptional()
  @Matches(/^https:\/\//, { message: 'Ảnh phải là đường dẫn https' })
  @MaxLength(500)
  imageUrl?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  explanation?: string | null;

  @IsBoolean()
  isCritical!: boolean;

  @IsOptional()
  @IsInt()
  moduleId?: number | null;

  @IsArray()
  @ArrayMinSize(1, { message: 'Chọn ít nhất một hạng' })
  @IsIn(HANG_THI, { each: true, message: 'Chỉ có hạng B và C1' })
  licenseClassCodes!: string[];

  @IsArray()
  @ArrayMinSize(2, { message: 'Cần ít nhất 2 đáp án' })
  @ArrayMaxSize(6)
  @ValidateNested({ each: true })
  @Type(() => DapAnDto)
  answers!: DapAnDto[];
}

class HoatDongDto {
  @IsBoolean()
  isActive!: boolean;
}

class NhapDto {
  @IsString()
  @MaxLength(5_000_000)
  csv!: string;
}

class ChuongDto {
  @IsString()
  @IsNotEmpty({ message: 'Chưa nhập tên chương' })
  @MaxLength(200)
  title!: string;
}

class SuaChuongDto extends ChuongDto {
  @IsBoolean()
  isPublished!: boolean;
}

class BaiHocDto {
  @IsString()
  @IsNotEmpty({ message: 'Chưa nhập tên bài học' })
  @MaxLength(200)
  title!: string;

  @IsOptional()
  @IsString()
  @MaxLength(20000)
  content?: string | null;

  @IsInt() @Min(0) @Max(10000) order!: number;
  @IsBoolean() isPublished!: boolean;
}

class TaiLieuDto {
  @IsString()
  @IsNotEmpty({ message: 'Chưa nhập tên tài liệu' })
  @MaxLength(200)
  title!: string;

  @IsIn(Object.values(ResourceType), { message: 'Loại tài liệu không hợp lệ' })
  type!: ResourceType;

  @Matches(/^https:\/\//, { message: 'Tài liệu phải là đường dẫn https' })
  @MaxLength(500)
  url!: string;

  @IsInt() @Min(0) @Max(10000) order!: number;
}

class CauHinhDto {
  @IsIn(HANG_THI, { message: 'Chỉ có hạng B và C1' })
  licenseClassCode!: string;

  @IsDateString({}, { message: 'Ngày hiệu lực không hợp lệ' })
  effectiveFrom!: string;

  @IsInt() @Min(1) @Max(200) questionCount!: number;
  @IsInt() @Min(0) @Max(200) criticalCount!: number;
  @IsInt() @Min(1) @Max(240) durationMinutes!: number;
  @IsInt() @Min(1) @Max(200) passScore!: number;
}

class LocCauHoi {
  @IsOptional() @IsIn(HANG_THI) licenseClassCode?: string;
  @IsOptional() @Type(() => Number) @IsInt() moduleId?: number;
  @IsOptional() @IsString() @MaxLength(200) q?: string;
  @IsOptional()
  @Transform(({ value }) => value === 'true')
  @IsBoolean()
  critical?: boolean;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page?: number;
}

class LocKetQua {
  @IsOptional() @IsIn(HANG_THI) licenseClassCode?: string;
  @IsOptional() @IsIn(['true', 'false']) passed?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page?: number;
}

const CO_TRANG = 50;

const truongCauHoi = {
  id: true,
  content: true,
  imageUrl: true,
  explanation: true,
  isCritical: true,
  isActive: true,
  moduleId: true,
  module: { select: { title: true } },
  licenseClasses: { select: { licenseClassCode: true } },
  answers: {
    select: { id: true, content: true, isCorrect: true },
    orderBy: { order: 'asc' },
  },
  _count: { select: { attemptAnswers: true, papers: true } },
} as const;

function kiemTraDapAn(answers: DapAnDto[]) {
  if (answers.filter((a) => a.isCorrect).length !== 1)
    throw new BadRequestException('Mỗi câu phải có đúng một đáp án đúng');
}

// Kiểm tra rồi trả dữ liệu ghi vào exam_configs
function duLieuCauHinh(c: CauHinhDto) {
  if (c.criticalCount > c.questionCount || c.passScore > c.questionCount)
    throw new BadRequestException(
      'Số câu điểm liệt và số câu đạt không được lớn hơn số câu của đề',
    );
  return {
    licenseClassCode: c.licenseClassCode,
    effectiveFrom: new Date(c.effectiveFrom),
    questionCount: c.questionCount,
    criticalCount: c.criticalCount,
    durationMinutes: c.durationMinutes,
    passScore: c.passScore,
  };
}

const viPhamKhoaNgoai = (error: unknown) =>
  error instanceof Prisma.PrismaClientKnownRequestError &&
  (error.code === 'P2003' || error.code === 'P2002');

@VaiTro('ADMIN')
@Controller('api/admin')
export class QuanTriDeThiController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly exams: DeThiService,
  ) {}

  @Get('questions')
  async cauHoi(
    @Query() { licenseClassCode, moduleId, q, critical, page = 1 }: LocCauHoi,
  ) {
    const where: Prisma.QuestionWhereInput = {
      ...(licenseClassCode
        ? { licenseClasses: { some: { licenseClassCode } } }
        : {}),
      ...(moduleId ? { moduleId } : {}),
      ...(critical ? { isCritical: true } : {}),
      ...(q ? { content: { contains: q, mode: 'insensitive' } } : {}),
    };
    const [total, items] = await Promise.all([
      this.prisma.question.count({ where }),
      this.prisma.question.findMany({
        where,
        select: truongCauHoi,
        orderBy: { id: 'desc' },
        skip: (page - 1) * CO_TRANG,
        take: CO_TRANG,
      }),
    ]);
    return { total, page, pageSize: CO_TRANG, items };
  }

  @Get('modules')
  chuong() {
    return this.prisma.learningModule.findMany({
      select: { id: true, title: true, licenseClassCode: true, isPublished: true },
      orderBy: [{ order: 'asc' }, { id: 'asc' }],
    });
  }

  @Post('modules')
  async themChuong(@Body() { title }: ChuongDto) {
    xoaNhoDanhMucBaiHoc();
    return this.prisma.learningModule.create({
      data: { title },
      select: { id: true, title: true, licenseClassCode: true },
    });
  }

  @Get('modules/:id/lessons')
  async baiHocCuaChuong(@Param('id', ParseIntPipe) id: number) {
    const found = await this.prisma.learningModule.findUnique({
      where: { id },
      select: {
        id: true,
        title: true,
        isPublished: true,
        lessons: {
          orderBy: [{ order: 'asc' }, { id: 'asc' }],
          select: {
            id: true,
            title: true,
            content: true,
            order: true,
            isPublished: true,
            resources: {
              orderBy: [{ order: 'asc' }, { id: 'asc' }],
              select: { id: true, title: true, type: true, url: true, order: true },
            },
          },
        },
      },
    });
    if (!found) throw new NotFoundException('Không có chương này');
    return found;
  }

  @Put('modules/:id')
  @HttpCode(204)
  async suaChuong(@Param('id', ParseIntPipe) id: number, @Body() data: SuaChuongDto) {
    const { count } = await this.prisma.learningModule.updateMany({ where: { id }, data });
    xoaNhoDanhMucBaiHoc();
    if (!count) throw new NotFoundException('Không có chương này');
  }

  @Post('modules/:id/lessons')
  async themBaiHoc(@Param('id', ParseIntPipe) moduleId: number, @Body() data: BaiHocDto) {
    try {
      const created = await this.prisma.lesson.create({
        data: Object.assign({}, data, { moduleId }),
        select: { id: true },
      });
      xoaNhoDanhMucBaiHoc();
      return created;
    } catch (error) {
      if (viPhamKhoaNgoai(error)) throw new NotFoundException('Không có chương này');
      throw error;
    }
  }

  // Bài đã có học viên học thì chỉ tắt (isPublished), không xóa
  @Put('lessons/:id')
  @HttpCode(204)
  async suaBaiHoc(@Param('id', ParseIntPipe) id: number, @Body() data: BaiHocDto) {
    const { count } = await this.prisma.lesson.updateMany({ where: { id }, data });
    xoaNhoDanhMucBaiHoc();
    if (!count) throw new NotFoundException('Không có bài học này');
  }

  @Post('lessons/:id/resources')
  async themTaiLieu(@Param('id', ParseIntPipe) lessonId: number, @Body() data: TaiLieuDto) {
    try {
      return await this.prisma.learningResource.create({
        data: Object.assign({}, data, { lessonId }),
        select: { id: true },
      });
    } catch (error) {
      if (viPhamKhoaNgoai(error)) throw new NotFoundException('Không có bài học này');
      throw error;
    }
  }

  @Put('resources/:id')
  @HttpCode(204)
  async suaTaiLieu(@Param('id', ParseIntPipe) id: number, @Body() data: TaiLieuDto) {
    const { count } = await this.prisma.learningResource.updateMany({ where: { id }, data });
    if (!count) throw new NotFoundException('Không có tài liệu này');
  }

  // learning_resources không có cột bật/tắt: gỡ tài liệu là xóa
  @Delete('resources/:id')
  @HttpCode(204)
  async xoaTaiLieu(@Param('id', ParseIntPipe) id: number) {
    const { count } = await this.prisma.learningResource.deleteMany({ where: { id } });
    if (!count) throw new NotFoundException('Không có tài liệu này');
  }

  @Post('questions')
  async tao(
    @NguoiHienTai() actor: NguoiDangNhap,
    @Body() { licenseClassCodes, answers, ...data }: CauHoiDto,
    @Ip() ip: string,
  ) {
    kiemTraDapAn(answers);
    return this.prisma.$transaction(async (tx) => {
      const question = await tx.question.create({
        data: {
          ...data,
          licenseClasses: {
            create: licenseClassCodes.map((licenseClassCode) => ({
              licenseClassCode,
            })),
          },
          answers: {
            create: answers.map(({ content, isCorrect }, order) => ({
              content,
              isCorrect,
              order,
            })),
          },
        },
        select: truongCauHoi,
      });
      await ghiNhatKy(tx, {
        actorId: actor.id,
        action: 'CREATE_QUESTION',
        entity: 'Question',
        entityId: question.id,
        ip,
      });
      return question;
    });
  }

  // Đáp án đã có người chọn trong bài thi thì không xóa được (khóa ngoại Restrict)
  @Put('questions/:id')
  async capNhat(
    @NguoiHienTai() actor: NguoiDangNhap,
    @Param('id', ParseIntPipe) id: number,
    @Body() { licenseClassCodes, answers, ...data }: CauHoiDto,
    @Ip() ip: string,
  ) {
    kiemTraDapAn(answers);
    try {
      return await this.prisma.$transaction(async (tx) => {
        const { count } = await tx.question.updateMany({ where: { id }, data });
        if (!count) throw new NotFoundException('Không có câu hỏi này');
        await tx.questionLicenseClass.deleteMany({ where: { questionId: id } });
        await tx.questionLicenseClass.createMany({
          data: licenseClassCodes.map((licenseClassCode) => ({
            questionId: id,
            licenseClassCode,
          })),
        });
        const keep = answers.flatMap((a) => (a.id ? [a.id] : []));
        await tx.answer.deleteMany({
          where: { questionId: id, id: { notIn: keep } },
        });
        for (const [order, { id: answerId, content, isCorrect }] of answers.entries()) {
          if (answerId) {
            const updated = await tx.answer.updateMany({
              where: { id: answerId, questionId: id },
              data: { content, isCorrect, order },
            });
            if (!updated.count)
              throw new BadRequestException('Đáp án không thuộc câu hỏi này');
          } else
            await tx.answer.create({
              data: { questionId: id, content, isCorrect, order },
            });
        }
        await ghiNhatKy(tx, {
          actorId: actor.id,
          action: 'UPDATE_QUESTION',
          entity: 'Question',
          entityId: id,
          ip,
        });
        return tx.question.findUniqueOrThrow({
          where: { id },
          select: truongCauHoi,
        });
      });
    } catch (error) {
      if (viPhamKhoaNgoai(error))
        throw new ConflictException(
          'Đáp án đã có trong bài thi của học viên nên không xóa được. Hãy ngừng dùng câu này và tạo câu mới.',
        );
      throw error;
    }
  }

  // Ngừng dùng thay vì xóa, để lịch sử thi vẫn xem lại được
  @Patch('questions/:id/active')
  @HttpCode(204)
  async datHoatDong(
    @NguoiHienTai() actor: NguoiDangNhap,
    @Param('id', ParseIntPipe) id: number,
    @Body() { isActive }: HoatDongDto,
    @Ip() ip: string,
  ) {
    await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.question.updateMany({
        where: { id },
        data: { isActive },
      });
      if (!count) throw new NotFoundException('Không có câu hỏi này');
      await ghiNhatKy(tx, {
        actorId: actor.id,
        action: isActive ? 'ENABLE_QUESTION' : 'DISABLE_QUESTION',
        entity: 'Question',
        entityId: id,
        ip,
      });
    });
  }

  // Cả file hợp lệ mới nhập; chương chưa có thì tạo mới (chưa xuất bản bài học)
  @Post('questions/import')
  async nhap(
    @NguoiHienTai() actor: NguoiDangNhap,
    @Body() { csv }: NhapDto,
    @Ip() ip: string,
  ) {
    const { rows, errors } = docNhap(csv);
    if (errors.length)
      throw new BadRequestException(errors.slice(0, 20).join('\n'));
    const ketQua = await this.prisma.$transaction(
      async (tx) => {
        const modules = new Map(
          (
            await tx.learningModule.findMany({ select: { id: true, title: true } })
          ).map((m) => [m.title.toLowerCase(), m.id]),
        );
        for (const row of rows) {
          const key = row.chapter.toLowerCase();
          if (!modules.has(key))
            modules.set(
              key,
              (
                await tx.learningModule.create({
                  data: { title: row.chapter },
                  select: { id: true },
                })
              ).id,
            );
          await tx.question.create({
            data: {
              content: row.content,
              explanation: row.explanation,
              imageUrl: row.imageUrl,
              isCritical: row.isCritical,
              moduleId: modules.get(key),
              licenseClasses: {
                create: row.classes.map((licenseClassCode) => ({
                  licenseClassCode,
                })),
              },
              answers: {
                create: row.answers.map((content, order) => ({
                  content,
                  order,
                  isCorrect: order === row.correct,
                })),
              },
            },
          });
        }
        await ghiNhatKy(tx, {
          actorId: actor.id,
          action: 'IMPORT_QUESTIONS',
          entity: 'Question',
          entityId: 'csv',
          ip,
          after: { count: rows.length },
        });
        return { created: rows.length };
      },
      { timeout: 120_000 },
    );
    xoaNhoDanhMucBaiHoc();
    return ketQua;
  }

  @Get('exam-configs')
  cauHinh() {
    return this.prisma.examConfig.findMany({
      select: {
        ...truongCauHinh,
        papers: {
          select: {
            id: true,
            number: true,
            isActive: true,
            _count: { select: { attempts: true } },
          },
          orderBy: { number: 'asc' },
        },
        _count: { select: { attempts: true } },
      },
      orderBy: [{ licenseClassCode: 'asc' }, { effectiveFrom: 'desc' }],
    });
  }

  @Post('exam-configs')
  async themCauHinh(
    @NguoiHienTai() actor: NguoiDangNhap,
    @Body() body: CauHinhDto,
    @Ip() ip: string,
  ) {
    const data = duLieuCauHinh(body);
    try {
      return await this.prisma.$transaction(async (tx) => {
        const config = await tx.examConfig.create({
          data,
          select: truongCauHinh,
        });
        await ghiNhatKy(tx, {
          actorId: actor.id,
          action: 'CREATE_EXAM_CONFIG',
          entity: 'ExamConfig',
          entityId: config.id,
          ip,
          after: { ...data, effectiveFrom: body.effectiveFrom },
        });
        return config;
      });
    } catch (error) {
      if (viPhamKhoaNgoai(error))
        throw new ConflictException('Hạng này đã có cấu hình cùng ngày hiệu lực');
      throw error;
    }
  }

  // Cấu hình đã có bộ đề hoặc bài thi thì không sửa, chỉ thêm cấu hình mới
  @Put('exam-configs/:id')
  async suaCauHinh(
    @NguoiHienTai() actor: NguoiDangNhap,
    @Param('id', ParseIntPipe) id: number,
    @Body() body: CauHinhDto,
    @Ip() ip: string,
  ) {
    const data = duLieuCauHinh(body);
    try {
      return await this.prisma.$transaction(async (tx) => {
        const { count } = await tx.examConfig.updateMany({
          where: { id, papers: { none: {} }, attempts: { none: {} } },
          data,
        });
        if (!count)
          throw new ConflictException(
            'Cấu hình không tồn tại hoặc đã được dùng; hãy thêm cấu hình mới',
          );
        await ghiNhatKy(tx, {
          actorId: actor.id,
          action: 'UPDATE_EXAM_CONFIG',
          entity: 'ExamConfig',
          entityId: id,
          ip,
          after: { ...data, effectiveFrom: body.effectiveFrom },
        });
        return tx.examConfig.findUniqueOrThrow({
          where: { id },
          select: truongCauHinh,
        });
      });
    } catch (error) {
      if (viPhamKhoaNgoai(error))
        throw new ConflictException('Hạng này đã có cấu hình cùng ngày hiệu lực');
      throw error;
    }
  }

  // Bộ đề cố định: rút ngẫu nhiên một lần theo cấu hình rồi giữ nguyên
  @Post('exam-configs/:id/papers')
  async themBoDe(
    @NguoiHienTai() actor: NguoiDangNhap,
    @Param('id', ParseIntPipe) id: number,
    @Ip() ip: string,
  ) {
    const config = await this.prisma.examConfig.findUnique({
      where: { id },
      select: {
        ...truongCauHinh,
        papers: { select: { number: true }, orderBy: { number: 'desc' }, take: 1 },
      },
    });
    if (!config) throw new NotFoundException('Không có cấu hình này');
    const ids = await this.exams.rutCauHoi(config);
    try {
      return await this.prisma.$transaction(async (tx) => {
        const paper = await tx.examPaper.create({
          data: {
            examConfigId: id,
            number: (config.papers[0]?.number ?? 0) + 1,
            questions: {
              create: shuffle(ids).map((questionId, order) => ({
                questionId,
                order,
              })),
            },
          },
          select: { id: true, number: true },
        });
        await ghiNhatKy(tx, {
          actorId: actor.id,
          action: 'CREATE_EXAM_PAPER',
          entity: 'ExamPaper',
          entityId: paper.id,
          ip,
        });
        return paper;
      });
    } catch (error) {
      if (viPhamKhoaNgoai(error))
        throw new ConflictException('Vừa có bộ đề khác được tạo, hãy thử lại');
      throw error;
    }
  }

  @Patch('papers/:id/active')
  @HttpCode(204)
  async boDeHoatDong(
    @Param('id', ParseIntPipe) id: number,
    @Body() { isActive }: HoatDongDto,
  ) {
    const { count } = await this.prisma.examPaper.updateMany({
      where: { id },
      data: { isActive },
    });
    if (!count) throw new NotFoundException('Không có bộ đề này');
  }

  @Get('exam-results')
  async ketQua(@Query() { licenseClassCode, passed, page = 1 }: LocKetQua) {
    const where: Prisma.ExamAttemptWhereInput = {
      ...(licenseClassCode ? { examConfig: { licenseClassCode } } : {}),
      ...(passed ? { passed: passed === 'true' } : {}),
    };
    const [total, items] = await Promise.all([
      this.prisma.examAttempt.count({ where }),
      this.prisma.examAttempt.findMany({
        where,
        select: {
          ...truongDongLuotThi,
          enrollment: {
            select: {
              id: true,
              student: { select: { user: { select: { name: true } } } },
            },
          },
        },
        orderBy: { startedAt: 'desc' },
        skip: (page - 1) * CO_TRANG,
        take: CO_TRANG,
      }),
    ]);
    return { total, page, pageSize: CO_TRANG, items };
  }

  @Get('exam-results/:id')
  async chiTietKetQua(@Param('id', ParseIntPipe) id: number) {
    const found = await this.prisma.examAttempt.count({ where: { id } });
    if (!found) throw new NotFoundException('Không có bài thi này');
    return xemLuotThi(this.prisma, this.exams, { id });
  }
}
