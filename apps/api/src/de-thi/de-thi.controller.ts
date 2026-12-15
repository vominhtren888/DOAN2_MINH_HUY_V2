import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  ForbiddenException,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { SkipThrottle, Throttle, ThrottlerGuard } from '@nestjs/throttler';
import type { Prisma } from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { type NguoiDangNhap, NguoiHienTai, Public, VaiTro } from '../xac-thuc/xac-thuc.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  hanNopCua,
  HANG_THI,
  GIA_HAN_NOP_MS,
} from './logic-de-thi.js';
import { DeThiService, truongDangLam } from './de-thi.service.js';

class BatDauThiThuDto {
  @IsIn(HANG_THI, { message: 'Chỉ có hạng B và C1' })
  licenseClassCode!: string;

  @IsOptional()
  @IsInt()
  paperId?: number;
}

class BatDauThiDto {
  @IsInt()
  enrollmentId!: number;

  @IsOptional()
  @IsInt()
  paperId?: number;
}

class ChonCauDto {
  @IsInt()
  questionId!: number;

  @IsOptional()
  @IsInt()
  answerId?: number | null;
}

class NopBaiDto {
  @IsArray()
  @ArrayMaxSize(200)
  @ValidateNested({ each: true })
  @Type(() => ChonCauDto)
  answers!: ChonCauDto[];
}

class NopThiThuDto extends NopBaiDto {
  @IsString()
  token!: string;
}

class TimCauHoi {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string;

  @IsOptional()
  @IsIn(HANG_THI, { message: 'Chỉ có hạng B và C1' })
  licenseClassCode?: string;

  @IsOptional()
  @IsIn(['wrong'])
  sort?: 'wrong';
}

class LocOnTap {
  @IsIn(HANG_THI, { message: 'Chỉ có hạng B và C1' })
  licenseClassCode!: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  moduleId?: number;

  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  critical?: boolean;
}

class KiemTraDto {
  @IsInt()
  questionId!: number;

  @IsInt()
  answerId!: number;
}

type TokenThiThu = { kind: 'trial'; c: number; q: number[]; d: number };

const cauChonCua = (answers: ChonCauDto[]) =>
  new Map(answers.map((a) => [a.questionId, a.answerId ?? null]));

// Bộ đếm "account" là của đăng nhập; các route này chỉ giới hạn theo IP
@SkipThrottle({ account: true })
@Controller('api')
export class DeThiController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly exams: DeThiService,
    private readonly jwt: JwtService,
  ) {}

  // Thông tin chọn đề cho cả trang công khai và học viên: không có đáp án
  @Public()
  @Get('exams/overview')
  tongQuan() {
    return Promise.all(
      HANG_THI.map(async (code) => {
        const where: Prisma.QuestionWhereInput = {
          isActive: true,
          licenseClasses: { some: { licenseClassCode: code } },
        };
        const config = await this.exams.cauHinhHienHanh(code).catch(() => null);
        const [papers, chapters, total, critical] = await Promise.all([
          config
            ? this.prisma.examPaper.findMany({
                where: { examConfigId: config.id, isActive: true },
                select: { id: true, number: true },
                orderBy: { number: 'asc' },
              })
            : [],
          this.prisma.learningModule.findMany({
            where: { questions: { some: where } },
            select: {
              id: true,
              title: true,
              _count: { select: { questions: { where } } },
            },
            orderBy: [{ order: 'asc' }, { id: 'asc' }],
          }),
          this.prisma.question.count({ where }),
          this.prisma.question.count({ where: { ...where, isCritical: true } }),
        ]);
        return {
          licenseClassCode: code,
          config,
          papers,
          chapters: chapters.map(({ _count, ...c }) => ({
            ...c,
            questionCount: _count.questions,
          })),
          questionCount: total,
          criticalCount: critical,
        };
      }),
    );
  }

  // Thi thử công khai: không lưu. Danh sách câu nằm trong token có chữ ký.
  @Public()
  @Post('exams/trial')
  @UseGuards(ThrottlerGuard)
  @Throttle({ ip: { ttl: 60_000, limit: 10 } })
  async batDauThiThu(@Body() { licenseClassCode, paperId }: BatDauThiThuDto) {
    const config = await this.exams.cauHinhHienHanh(licenseClassCode);
    const ids = await this.exams.rutCauHoi(config, paperId);
    const deadline = hanNopCua(new Date(), config.durationMinutes);
    const token = await this.jwt.signAsync(
      { kind: 'trial', c: config.id, q: ids, d: deadline.getTime() },
      {
        expiresIn: Math.ceil(
          (config.durationMinutes * 60_000 + GIA_HAN_NOP_MS) / 1000,
        ),
      },
    );
    return {
      token,
      deadline,
      config,
      questions: await this.exams.cauHoiDeLamBai(ids),
    };
  }

  @Public()
  @Post('exams/trial/submit')
  @HttpCode(200)
  @UseGuards(ThrottlerGuard)
  @Throttle({ ip: { ttl: 60_000, limit: 10 } })
  async nopThiThu(@Body() { token, answers }: NopThiThuDto) {
    const payload = await this.jwt
      .verifyAsync<TokenThiThu>(token)
      .catch(() => null);
    if (payload?.kind !== 'trial')
      throw new BadRequestException('Bài thi đã quá giờ nộp hoặc không hợp lệ');
    const config = await this.prisma.examConfig.findUniqueOrThrow({
      where: { id: payload.c },
      select: { passScore: true, questionCount: true, durationMinutes: true },
    });
    const picks = cauChonCua(answers);
    return {
      config,
      ...(await this.exams.xemLai(
        payload.q.map((questionId) => ({
          questionId,
          selectedAnswerId: picks.get(questionId) ?? null,
        })),
        config.passScore,
      )),
    };
  }

  // Học viên: lịch sử thi và các ghi danh được phép thi
  @VaiTro('STUDENT')
  @Get('student/exams')
  async lichSu(@NguoiHienTai() user: NguoiDangNhap) {
    const [enrollments, attempts] = await Promise.all([
      this.prisma.enrollment.findMany({
        where: {
          student: { userId: user.id },
          registration: { course: { licenseClassCode: { in: [...HANG_THI] } } },
        },
        select: {
          id: true,
          registration: {
            select: { course: { select: { licenseClassCode: true } } },
          },
        },
        orderBy: { id: 'desc' },
      }),
      this.prisma.examAttempt.findMany({
        where: { enrollment: { student: { userId: user.id } } },
        select: truongDongLuotThi,
        orderBy: { startedAt: 'desc' },
      }),
    ]);
    return {
      enrollments: enrollments.map((e) => ({
        id: e.id,
        licenseClassCode: e.registration.course.licenseClassCode,
      })),
      attempts,
    };
  }

  @VaiTro('STUDENT')
  @Post('student/exams')
  async batDau(
    @NguoiHienTai() user: NguoiDangNhap,
    @Body() { enrollmentId, paperId }: BatDauThiDto,
  ) {
    const enrollment = await this.prisma.enrollment.findFirst({
      where: { id: enrollmentId, student: { userId: user.id } },
      select: {
        registration: {
          select: { course: { select: { licenseClassCode: true } } },
        },
      },
    });
    if (!enrollment) throw new ForbiddenException();
    const code = enrollment.registration.course.licenseClassCode;
    if (!(HANG_THI as readonly string[]).includes(code))
      throw new BadRequestException('Chỉ có thi thử hạng B và C1');
    const config = await this.exams.cauHinhHienHanh(code);
    const ids = await this.exams.rutCauHoi(config, paperId);
    const critical = new Set(
      (
        await this.prisma.question.findMany({
          where: { id: { in: ids }, isCritical: true },
          select: { id: true },
        })
      ).map((q) => q.id),
    );
    return this.prisma.examAttempt.create({
      data: {
        enrollmentId,
        examConfigId: config.id,
        paperId: paperId ?? null,
        answers: {
          create: ids.map((questionId, order) => ({
            questionId,
            order,
            isCritical: critical.has(questionId),
          })),
        },
      },
      select: { id: true },
    });
  }

  @VaiTro('STUDENT')
  @Get('student/exams/:id')
  async luotThi(
    @NguoiHienTai() user: NguoiDangNhap,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return xemLuotThi(this.prisma, this.exams, {
      id,
      enrollment: { student: { userId: user.id } },
    });
  }

  @VaiTro('STUDENT')
  @Post('student/exams/:id/submit')
  @HttpCode(200)
  async nop(
    @NguoiHienTai() user: NguoiDangNhap,
    @Param('id', ParseIntPipe) id: number,
    @Body() { answers }: NopBaiDto,
  ) {
    const attempt = await this.prisma.examAttempt.findFirst({
      where: { id, enrollment: { student: { userId: user.id } } },
      select: {
        startedAt: true,
        submittedAt: true,
        examConfig: { select: { durationMinutes: true, passScore: true } },
        answers: { select: { questionId: true }, orderBy: { order: 'asc' } },
      },
    });
    if (!attempt) throw new ForbiddenException();
    if (attempt.submittedAt) throw new ConflictException('Bài này đã nộp');
    const late =
      Date.now() >
      hanNopCua(attempt.startedAt, attempt.examConfig.durationMinutes).getTime() +
        GIA_HAN_NOP_MS;
    const picks = late ? new Map<number, number | null>() : cauChonCua(answers);
    const result = await this.exams.xemLai(
      attempt.answers.map(({ questionId }) => ({
        questionId,
        selectedAnswerId: picks.get(questionId) ?? null,
      })),
      attempt.examConfig.passScore,
    );
    await this.prisma.$transaction(async (tx) => {
      // Điều kiện submittedAt: null chặn hai lần nộp cùng lúc
      const { count } = await tx.examAttempt.updateMany({
        where: { id, submittedAt: null },
        data: {
          submittedAt: new Date(),
          correctCount: result.correctCount,
          failedCritical: result.failedCritical,
          passed: result.passed,
        },
      });
      if (!count) throw new ConflictException('Bài này đã nộp');
      // Một lệnh cho cả bài: update từng câu nối tiếp quá 5 giây trên Neon (~0,4 giây mỗi lệnh) và gây 500
      const qs = result.questions;
      await tx.$executeRaw`
        UPDATE exam_attempt_answers a
        SET "selectedAnswerId" = v.sel, "isCorrect" = v.ok
        FROM unnest(${qs.map((q) => q.id)}::int[], ${qs.map((q) => q.selectedAnswerId)}::int[], ${qs.map((q) => q.isCorrect)}::bool[]) AS v(qid, sel, ok)
        WHERE a."attemptId" = ${id} AND a."questionId" = v.qid`;
    }, { timeout: 30_000, maxWait: 10_000 });
    return xemLuotThi(this.prisma, this.exams, { id });
  }

  // Ôn tập: lấy câu theo chương hoặc câu điểm liệt, kiểm tra từng câu ở server
  @VaiTro('STUDENT')
  @Get('practice/questions')
  onTap(@Query() { licenseClassCode, moduleId, critical }: LocOnTap) {
    return this.prisma.question.findMany({
      where: {
        isActive: true,
        licenseClasses: { some: { licenseClassCode } },
        ...(moduleId ? { moduleId } : {}),
        ...(critical ? { isCritical: true } : {}),
      },
      select: truongDangLam,
      orderBy: { id: 'asc' },
      take: 600,
    });
  }

  // Tra cứu: từ khóa trong câu hỏi hoặc đáp án; sort=wrong là 50 câu bị làm sai nhiều nhất ở mọi bài thi thử đã nộp
  @VaiTro('STUDENT')
  @Get('practice/search')
  async tim(@Query() { q, licenseClassCode, sort }: TimCauHoi) {
    const keyword = q?.trim();
    const where: Prisma.QuestionWhereInput = {
      isActive: true,
      ...(licenseClassCode ? { licenseClasses: { some: { licenseClassCode } } } : {}),
      ...(keyword
        ? {
            OR: [
              { content: { contains: keyword, mode: 'insensitive' } },
              { answers: { some: { content: { contains: keyword, mode: 'insensitive' } } } },
            ],
          }
        : {}),
    };
    const select = {
      id: true,
      content: true,
      imageUrl: true,
      isCritical: true,
      explanation: true,
      answers: { select: { id: true, content: true, isCorrect: true }, orderBy: { order: 'asc' } },
    } as const;
    if (sort === 'wrong') {
      const groups = await this.prisma.examAttemptAnswer.groupBy({
        by: ['questionId'],
        where: { isCorrect: false, attempt: { submittedAt: { not: null } }, question: where },
        _count: { questionId: true },
        orderBy: { _count: { questionId: 'desc' } },
        take: 50,
      });
      const rows = await this.prisma.question.findMany({ where: { id: { in: groups.map((g) => g.questionId) } }, select });
      return groups.flatMap((g) => {
        const row = rows.find((r) => r.id === g.questionId);
        return row ? [{ ...row, wrongCount: g._count.questionId }] : [];
      });
    }
    return this.prisma.question.findMany({ where, select, orderBy: { id: 'asc' }, take: 50 });
  }

  @VaiTro('STUDENT')
  @Post('practice/check')
  @HttpCode(200)
  async kiemTra(@Body() { questionId, answerId }: KiemTraDto) {
    const q = await this.prisma.question.findFirst({
      where: { id: questionId, isActive: true },
      select: {
        isCritical: true,
        explanation: true,
        answers: { select: { id: true, isCorrect: true } },
      },
    });
    if (!q || !q.answers.some((a) => a.id === answerId))
      throw new BadRequestException('Câu hỏi hoặc đáp án không hợp lệ');
    const correctAnswerId = q.answers.find((a) => a.isCorrect)?.id ?? null;
    return {
      correctAnswerId,
      isCorrect: answerId === correctAnswerId,
      isCritical: q.isCritical,
      explanation: q.explanation,
    };
  }
}

export const truongDongLuotThi = {
  id: true,
  startedAt: true,
  submittedAt: true,
  correctCount: true,
  failedCritical: true,
  passed: true,
  paper: { select: { number: true } },
  examConfig: {
    select: {
      licenseClassCode: true,
      questionCount: true,
      passScore: true,
      durationMinutes: true,
    },
  },
} as const;

// Chưa nộp: chỉ câu hỏi và đồng hồ. Đã nộp: điểm lưu lúc chấm, đáp án đúng, giải thích.
export async function xemLuotThi(
  prisma: PrismaService,
  exams: DeThiService,
  where: Prisma.ExamAttemptWhereInput,
) {
  const attempt = await prisma.examAttempt.findFirst({
    where,
    select: {
      ...truongDongLuotThi,
      answers: {
        select: { questionId: true, selectedAnswerId: true, isCorrect: true },
        orderBy: { order: 'asc' },
      },
    },
  });
  if (!attempt) throw new ForbiddenException();
  const { answers, ...row } = attempt;
  const deadline = hanNopCua(row.startedAt, row.examConfig.durationMinutes);
  if (!row.submittedAt)
    return {
      ...row,
      deadline,
      questions: await exams.cauHoiDeLamBai(answers.map((a) => a.questionId)),
    };
  const stored = new Map(answers.map((a) => [a.questionId, a.isCorrect]));
  const { questions } = await exams.xemLai(
    answers.map((a) => ({
      questionId: a.questionId,
      selectedAnswerId: a.selectedAnswerId,
    })),
    row.examConfig.passScore,
  );
  return {
    ...row,
    deadline,
    questions: questions.map((q) => ({
      ...q,
      isCorrect: stored.get(q.id) ?? q.isCorrect,
    })),
  };
}
