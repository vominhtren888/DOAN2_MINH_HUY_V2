import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module.js';

async function bootstrap() {
  try {
    process.loadEnvFile();
  } catch {
    // production đặt biến môi trường trực tiếp, không có file .env
  }
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  // Lấy IP thật để giới hạn đăng nhập. Dev: web chuyển tiếp /api từ cùng máy.
  // Production: TRUST_PROXY = số proxy đứng trước API (Vercel rewrite + proxy của Render = 2).
  const hops = Number(process.env.TRUST_PROXY);
  app.set('trust proxy', hops > 0 ? hops : 'loopback');
  app.enableCors({ origin: process.env.WEB_URL ?? 'http://localhost:3000' });
  app.enableShutdownHooks();
  // 3000 là cổng của Next.js
  await app.listen(process.env.PORT ?? 3001);
}
await bootstrap();
