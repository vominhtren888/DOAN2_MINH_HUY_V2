# Hệ thống website và quản lý đào tạo lái xe ô tô Minh Huy (Đồ án 2), bản Supabase

Monorepo npm workspaces. Chỉ hạng B và C1. Quy chuẩn: [CLAUDE.md](CLAUDE.md). Kế hoạch: [KE-HOACH-SUPABASE.md](KE-HOACH-SUPABASE.md). Tiến độ: [docs/PROGRESS.md](docs/PROGRESS.md).

| Thư mục | Nội dung |
| --- | --- |
| `apps/web` | Next.js + Tailwind, cổng 3000 |
| `packages/shared` | Hằng số, kiểu dùng chung |
| `supabase/` | `config.jsonc`, `migrations/` (SQL), `seed.sql`, `tests/` |
| `reference/apps-api-nestjs` | NestJS + Prisma cũ, **chỉ để tham khảo**, không chạy, không nằm trong workspaces |
| `docs` | Tài liệu |

## Cần có

Node.js 24, Git, **Docker Desktop hoặc OrbStack** (Supabase cục bộ chạy trong container). Supabase CLI chạy qua `npx supabase` (hiện dùng 3.6.0).

## Supabase cục bộ

Cổng mặc định (theo `supabase/config.jsonc`):

| Dịch vụ | Cổng |
| --- | --- |
| API (REST/Auth/Realtime) | 54321 |
| PostgreSQL | 54322 (`postgresql://postgres:postgres@127.0.0.1:54322/postgres`) |
| Studio | 54323 |
| Inbucket (email thử) | 54324 |

```bash
npx supabase start
```

Nạp lại toàn bộ schema và seed từ đầu (chạy 11 migration, rồi `supabase/seed.sql`):

```bash
npx supabase db reset
```

Sinh kiểu TypeScript cho web:

```bash
npx supabase gen types typescript --local > apps/web/src/types/database.ts
```

Thử các ràng buộc viết tay (CHECK, EXCLUDE, trigger, RLS), trên DB cục bộ đang chạy:

```bash
psql "postgresql://postgres:postgres@127.0.0.1:54322/postgres" -v ON_ERROR_STOP=1 -f supabase/tests/rang_buoc.sql
```

Sinh lại `supabase/seed.sql` (cần `scripts/data/` cục bộ, không nằm trong Git):

```bash
node scripts/sinh-seed-supabase.mjs
```

Tắt: `npx supabase stop`. Tài khoản `[TEST]` trong seed chưa đăng nhập được; Auth làm ở Lệnh 2.

## Web

```bash
npm install
```

```bash
cp -n apps/web/.env.example apps/web/.env.local
```

Điền `NEXT_PUBLIC_SUPABASE_ANON_KEY` từ kết quả `supabase start` (khóa `anon`). Không đặt khóa bí mật nào vào biến `NEXT_PUBLIC_*`.

```bash
npm run dev:web
```

Kiểm tra:

```bash
npm run build -w web
```

```bash
npm run lint -w web
```

Lưu ý: các trang cần dữ liệu từ API cũ chưa chạy cho tới giai đoạn 9 (chuyển lớp truy cập dữ liệu); trang công khai tĩnh vẫn mở được.

## Bảo mật

Không commit `.env*` (trừ `.env.example`), khóa API, mật khẩu, dữ liệu học viên thật. `.gitignore` chặn `docs/DANH_SACH_TAI_KHOAN_HOC_VIEN.md`, `scripts/data/`, `scripts/import-hoc-vien-khoa-231-232-234.mjs`.

## Skill cho Claude Code

Hai skill của dự án nằm trong `.claude/skills/`. Skill bên thứ ba không commit vào Git; cài lại theo `skills-lock.json`.
