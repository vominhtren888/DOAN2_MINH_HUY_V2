import { Controller, Get, NotFoundException, Param, Query } from '@nestjs/common';
import { Public } from '../xac-thuc/xac-thuc.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { boDau } from './bo-dau.js';

// Chỉ những khóa này được trả ra ngoài; thiết lập khác (nếu có) ở lại server.
const CAI_DAT_CONG_KHAI = [
  'center_name',
  'address',
  'hotline',
  'working_hours',
  'teacher',
  'intake_schedule',
  'duration',
  'extra_practice_fee',
  'legal_updated_at',
  'email',
  'zalo',
  'facebook',
  'logo_url',
];

const truongKhoaHoc = {
  code: true,
  name: true,
  vehicles: true,
  minAge: true,
  validityYears: true,
  trainingHoursManual: true,
  trainingHoursAuto: true,
  trainingKm: true,
  courses: {
    orderBy: { transmission: 'asc' },
    select: {
      transmission: true,
      tuition: true,
      description: true,
      installments: {
        orderBy: { order: 'asc' },
        select: { order: true, amount: true, dueNote: true },
      },
    },
  },
  datRequirements: {
    orderBy: { transmission: 'asc' },
    select: {
      transmission: true,
      minKm: true,
      minHours: true,
      requiresNight: true,
    },
  },
} as const;

const truongBaiViet = {
  slug: true,
  title: true,
  summary: true,
  imageUrl: true,
  publishedAt: true,
  category: { select: { slug: true, name: true } },
} as const;

// Bài nháp và bài hẹn giờ không được lộ ra ngoài
const daDang = () => ({ publishedAt: { lte: new Date() } });

@Public()
@Controller('api/public')
export class CongKhaiController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('site-info')
  async thongTinTrang() {
    const rows = await this.prisma.setting.findMany({
      where: { key: { in: CAI_DAT_CONG_KHAI } },
    });
    return Object.fromEntries(rows.map((r) => [r.key, r.value]));
  }

  @Get('courses')
  khoaHoc() {
    return this.prisma.licenseClass.findMany({
      orderBy: { code: 'asc' },
      select: truongKhoaHoc,
    });
  }

  @Get('courses/:code')
  async chiTietKhoaHoc(@Param('code') code: string) {
    const found = await this.prisma.licenseClass.findUnique({
      where: { code: code.toUpperCase() },
      select: truongKhoaHoc,
    });
    if (!found) throw new NotFoundException();
    return found;
  }

  @Get('intakes')
  khaiGiang() {
    // startDate là cột DATE: so với đầu ngày hôm nay theo giờ Việt Nam
    const today = new Date(Date.now() + 7 * 3600_000)
      .toISOString()
      .slice(0, 10);
    return this.prisma.intake.findMany({
      where: { status: 'OPEN', startDate: { gte: new Date(today) } },
      orderBy: { startDate: 'asc' },
      select: { id: true, licenseClassCode: true, startDate: true },
    });
  }

  @Get('posts')
  async baiViet(@Query('q') q?: unknown) {
    const tu = typeof q === 'string' ? boDau(q.trim().slice(0, 100)) : '';
    // shortcut: bỏ dấu ở bộ nhớ nên phải tải mọi bài đã đăng khi có từ khóa; có nhiều bài thì thêm cột/chỉ mục unaccent (cần migration)
    const bai = await this.prisma.post.findMany({
      where: daDang(),
      orderBy: { publishedAt: 'desc' },
      take: tu ? undefined : 50,
      select: { ...truongBaiViet, ...(tu ? { content: true } : {}) },
    });
    if (!tu) return bai;
    return bai
      .filter(({ title, summary, content }: any) =>
        boDau(`${title} ${summary ?? ''} ${content ?? ''}`).includes(tu),
      )
      .slice(0, 50)
      .map(({ content: _bo, ...con }: any) => con);
  }

  @Get('posts/:slug')
  async chiTietBaiViet(@Param('slug') slug: string) {
    const found = await this.prisma.post.findFirst({
      where: { slug, ...daDang() },
      select: { ...truongBaiViet, content: true },
    });
    if (!found) throw new NotFoundException();
    return found;
  }

  @Get('faqs')
  hoiDap() {
    return this.prisma.faq.findMany({
      orderBy: [{ group: 'asc' }, { order: 'asc' }],
      select: { id: true, group: true, question: true, answer: true },
    });
  }
}
