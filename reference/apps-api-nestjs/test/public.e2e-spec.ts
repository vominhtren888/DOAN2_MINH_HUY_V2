import { jest } from '@jest/globals';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

// Prisma giả: kiểm tra điều kiện lọc mà không đụng database thật
const find = (value: unknown) =>
  jest.fn<(args?: any) => Promise<unknown>>().mockResolvedValue(value);

const prisma = {
  setting: { findMany: find([{ key: 'hotline', value: 'TEST' }]) },
  licenseClass: { findMany: find([]), findUnique: find(null) },
  intake: { findMany: find([]) },
  post: { findMany: find([]), findFirst: find(null) },
  faq: { findMany: find([]) },
};

describe('API công khai (e2e)', () => {
  let app: INestApplication<App>;
  const get = (path: string) => request(app.getHttpServer()).get(path);

  beforeAll(async () => {
    const fixture = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue(prisma)
      .compile();
    app = fixture.createNestApplication();
    await app.init();
  });

  afterAll(() => app.close());

  it('site-info chỉ hỏi các khóa công khai', async () => {
    await get('/api/public/site-info').expect(200, { hotline: 'TEST' });
    const { where } = prisma.setting.findMany.mock.calls[0][0];
    expect(where.key.in).toContain('hotline');
  });

  it.each(['courses', 'intakes', 'posts', 'faqs'])('%s trả 200', (path) =>
    get(`/api/public/${path}`).expect(200, []),
  );

  it('hạng không tồn tại trả 404, mã được viết hoa', async () => {
    await get('/api/public/courses/a1').expect(404);
    expect(prisma.licenseClass.findUnique.mock.calls[0][0].where).toEqual({
      code: 'A1',
    });
  });

  it('bài viết luôn lọc theo ngày xuất bản (không lộ bản nháp)', async () => {
    await get('/api/public/posts/nhap').expect(404);
    for (const call of [
      prisma.post.findFirst.mock.calls[0],
      prisma.post.findMany.mock.calls[0],
    ]) {
      expect(call[0].where.publishedAt.lte).toBeInstanceOf(Date);
    }
  });

  it('chỉ lấy đợt khai giảng đang mở', () => {
    expect(prisma.intake.findMany.mock.calls[0][0].where.status).toBe('OPEN');
  });

  it('tìm tin theo từ khóa vẫn không lộ bản nháp', async () => {
    await get('/api/public/posts?q=%20luat%20').expect(200, []);
    const { where } = prisma.post.findMany.mock.calls.at(-1)![0];
    expect(where.publishedAt.lte).toBeInstanceOf(Date);
  });

  it('tìm tin không dấu ra bài có dấu, không trả nội dung bài', async () => {
    prisma.post.findMany.mockResolvedValueOnce([
      { slug: 'a', title: 'Luật Giao thông đường bộ', summary: null, content: 'x' },
      { slug: 'b', title: 'Học phí', summary: 'Bảng giá', content: 'Đóng 2 đợt' },
    ]);
    const res = await get('/api/public/posts?q=DUONG%20bo').expect(200);
    expect(res.body).toEqual([
      { slug: 'a', title: 'Luật Giao thông đường bộ', summary: null },
    ]);
  });

  it('tìm tin có dấu cũng ra bài trong nội dung', async () => {
    prisma.post.findMany.mockResolvedValueOnce([
      { slug: 'b', title: 'Học phí', summary: null, content: 'Đóng 2 đợt' },
    ]);
    const res = await get(`/api/public/posts?q=${encodeURIComponent('đợt')}`).expect(200);
    expect(res.body).toHaveLength(1);
  });
});
