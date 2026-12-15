# Hệ thống website và quản lý đào tạo lái xe ô tô Minh Huy (Đồ án 2)

Monorepo npm workspaces:

- `apps/web`: Next.js + Tailwind, cổng 3000
- `apps/api`: NestJS + Prisma + PostgreSQL cục bộ, cổng 3001
- `packages/shared`: hằng số, kiểu dùng chung
- `docs`: [phạm vi V2](docs/Minh_Huy_File_Chot_Trien_Khai_v2.md), [quyết định chốt thêm](docs/BUSINESS_RULES.md), [tiến độ](docs/PROGRESS.md), [kế hoạch](docs/KE-HOACH.md), [kiến trúc](docs/ARCHITECTURE.md), [database](docs/DATABASE.md), [ERD](docs/ERD.md), [báo cáo đọc hiểu](docs/PROJECT_UNDERSTANDING_REVIEW.md)
- [CLAUDE.md](CLAUDE.md): quy chuẩn dự án

## Cài đặt

Cần Node.js 24 và Git. Mọi lệnh chạy ở thư mục gốc.

1. Cài thư viện:

```bash
npm install
```

2. Tạo project tại <https://neon.tech>, chép chuỗi kết nối (tắt "Connection pooling").

3. Tạo file môi trường, rồi dán chuỗi kết nối vào `apps/api/.env`:

```bash
cp -n apps/api/.env.example apps/api/.env
```

```bash
cp -n apps/web/.env.example apps/web/.env.local
```

Để đăng nhập thử, điền thêm trong `apps/api/.env`: `JWT_SECRET` (từ 32 ký tự) và `SEED_TEST_PASSWORD` (từ 12 ký tự). Seed sẽ tạo 5 tài khoản TEST dùng chung mật khẩu đó: `admin@minhhuy.test`, `tuvan@minhhuy.test`, `ketoan@minhhuy.test`, `giaovien@minhhuy.test`, `test_hocvien@gmail.com`.

4. Tạo bảng và nạp dữ liệu trung tâm:

```bash
npm run db:setup
```

5. Chạy (mỗi lệnh một terminal):

```bash
npm run dev:api
```

```bash
npm run dev:web
```

## Kiểm tra

```bash
npm run build
```

```bash
npm run lint
```

```bash
npm test
```

Test trình duyệt đọc dữ liệu thật nên cần `apps/api/.env` (lần đầu tải Chromium cho Playwright):

```bash
npx playwright install chromium
```

```bash
npm run test:e2e
```

## Skill cho Claude Code

Hai skill của dự án nằm trong `.claude/skills/`. Skill bên thứ ba không commit vào Git; cài lại theo `skills-lock.json`.
