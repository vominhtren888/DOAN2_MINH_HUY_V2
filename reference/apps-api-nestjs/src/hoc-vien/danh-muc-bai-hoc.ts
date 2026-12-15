import type { PrismaService } from '../prisma/prisma.service.js';

// Danh mục chương/bài đã công bố theo hạng, nhớ 45 giây trong tiến trình; Admin sửa nội dung thì xóa ngay
const THOI_GIAN_NHO_MS = process.env.NODE_ENV === 'test' ? 0 : 45_000;
const nho = new Map<string, { du: Promise<DanhMuc>; het: number }>();

export type DanhMuc = {
  id: number;
  title: string;
  lessons: { id: number; title: string }[];
}[];

export const xoaNhoDanhMucBaiHoc = () => nho.clear();

// shortcut: nhớ theo từng tiến trình API, chạy nhiều bản thì Admin sửa có thể chậm tối đa 45 giây ở bản khác
export function danhMucBaiHoc(prisma: PrismaService, code: string): Promise<DanhMuc> {
  const cu = nho.get(code);
  if (cu && cu.het > Date.now()) return cu.du;
  const du = prisma.learningModule.findMany({
    where: {
      isPublished: true,
      OR: [{ licenseClassCode: null }, { licenseClassCode: code }],
      lessons: { some: { isPublished: true } },
    },
    orderBy: [{ order: 'asc' }, { id: 'asc' }],
    select: {
      id: true,
      title: true,
      lessons: {
        where: { isPublished: true },
        orderBy: [{ order: 'asc' }, { id: 'asc' }],
        select: { id: true, title: true },
      },
    },
  });
  if (THOI_GIAN_NHO_MS) {
    nho.set(code, { du, het: Date.now() + THOI_GIAN_NHO_MS });
    du.catch(() => nho.delete(code));
  }
  return du;
}
