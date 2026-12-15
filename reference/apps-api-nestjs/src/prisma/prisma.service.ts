import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

// Prisma tự kết nối ở truy vấn đầu tiên, nên test không cần database.
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  // Nối sẵn lúc khởi động để request đầu tiên không phải chờ bắt tay TLS với Neon; lỗi thì để truy vấn đầu tự nối lại
  onModuleInit() {
    void this.$connect().catch(() => undefined);
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
