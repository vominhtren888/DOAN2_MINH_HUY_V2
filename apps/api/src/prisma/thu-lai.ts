import { Prisma } from '@prisma/client';

// Neon tự ngủ khi rảnh; truy vấn đầu tiên sau đó có thể lỗi kết nối (P1001/P1002/P1017). Chỉ dùng cho truy vấn ĐỌC.
const LOI_KET_NOI = new Set(['P1001', 'P1002', 'P1017']);

export async function thuLai<T>(chay: () => Promise<T>, lan = 3): Promise<T> {
  for (let i = 1; ; i++) {
    try {
      return await chay();
    } catch (error) {
      const code = error instanceof Prisma.PrismaClientKnownRequestError ? error.code : undefined;
      const khoiDong = error instanceof Prisma.PrismaClientInitializationError;
      if (i >= lan || !(khoiDong || (code && LOI_KET_NOI.has(code)))) throw error;
      await new Promise((r) => setTimeout(r, 500 * i));
    }
  }
}
