import { ConflictException, Injectable } from '@nestjs/common';
import type { ExamConfig } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import { grade, chonCauHoi, homNayVN } from './logic-de-thi.js';

// Câu hỏi khi đang làm bài: không có đáp án đúng, giải thích, điểm liệt
export const truongDangLam = {
  id: true,
  content: true,
  imageUrl: true,
  answers: { select: { id: true, content: true }, orderBy: { order: 'asc' } },
} as const;

const truongXemLai = {
  id: true,
  content: true,
  imageUrl: true,
  isCritical: true,
  explanation: true,
  answers: {
    select: { id: true, content: true, isCorrect: true },
    orderBy: { order: 'asc' },
  },
} as const;

export const truongCauHinh = {
  id: true,
  licenseClassCode: true,
  effectiveFrom: true,
  questionCount: true,
  criticalCount: true,
  durationMinutes: true,
  passScore: true,
} as const;

type CauDaChon = { questionId: number; selectedAnswerId: number | null };

@Injectable()
export class DeThiService {
  constructor(private readonly prisma: PrismaService) {}

  // Cấu hình áp dụng = effectiveFrom lớn nhất không sau hôm nay
  async cauHinhHienHanh(licenseClassCode: string) {
    const config = await this.prisma.examConfig.findFirst({
      where: { licenseClassCode, effectiveFrom: { lte: homNayVN() } },
      orderBy: { effectiveFrom: 'desc' },
      select: truongCauHinh,
    });
    if (!config)
      throw new ConflictException(
        `Hạng ${licenseClassCode} chưa có cấu hình đề thi đang hiệu lực`,
      );
    return config;
  }

  // Đề cố định của cấu hình, hoặc đề ngẫu nhiên từ kho câu đang dùng
  async rutCauHoi(
    config: Pick<
      ExamConfig,
      'id' | 'licenseClassCode' | 'questionCount' | 'criticalCount'
    >,
    paperId?: number,
  ) {
    if (paperId) {
      const paper = await this.prisma.examPaper.findFirst({
        where: { id: paperId, examConfigId: config.id, isActive: true },
        select: {
          questions: { select: { questionId: true }, orderBy: { order: 'asc' } },
        },
      });
      if (!paper)
        throw new ConflictException('Bộ đề này không còn dùng cho hạng đã chọn');
      return paper.questions.map((q) => q.questionId);
    }
    const ids = chonCauHoi(
      await this.prisma.question.findMany({
        where: {
          isActive: true,
          licenseClasses: { some: { licenseClassCode: config.licenseClassCode } },
        },
        select: { id: true, isCritical: true },
      }),
      config,
    );
    if (!ids)
      throw new ConflictException(
        'Kho câu hỏi chưa đủ câu (hoặc câu điểm liệt) để tạo đề',
      );
    return ids;
  }

  async cauHoiDeLamBai(ids: number[]) {
    const rows = await this.prisma.question.findMany({
      where: { id: { in: ids } },
      select: truongDangLam,
    });
    const byId = new Map(rows.map((q) => [q.id, q]));
    return ids.flatMap((id) => byId.get(id) ?? []);
  }

  // Chấm ở server. Đáp án không thuộc câu hỏi thì coi như bỏ trống.
  async xemLai(picked: CauDaChon[], passScore: number) {
    const rows = await this.prisma.question.findMany({
      where: { id: { in: picked.map((p) => p.questionId) } },
      select: truongXemLai,
    });
    const byId = new Map(rows.map((q) => [q.id, q]));
    const questions = picked.flatMap(({ questionId, selectedAnswerId }) => {
      const q = byId.get(questionId);
      if (!q) return [];
      const selected = q.answers.some((a) => a.id === selectedAnswerId)
        ? selectedAnswerId
        : null;
      const correctAnswerId = q.answers.find((a) => a.isCorrect)?.id ?? null;
      return {
        ...q,
        selectedAnswerId: selected,
        correctAnswerId,
        isCorrect: selected !== null && selected === correctAnswerId,
      };
    });
    return { ...grade(questions, passScore), questions };
  }
}
