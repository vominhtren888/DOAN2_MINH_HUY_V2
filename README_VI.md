# GHI CHÚ MÃ NGUỒN TIẾNG VIỆT — THƯ MỤC GỐC (`export-supabase/`)

Đây là thư mục chứa **toàn bộ mã nguồn chạy thật** của Hệ thống Web Trung tâm Đào tạo Lái xe Ô tô Minh Huy.

- `apps/web/` — **Ứng dụng Web Full-stack (Next.js 16 + React 19 + TypeScript)** gồm cả Frontend giao diện (`src/app`, `src/components`) và Backend API (`src/app/api`, `src/lib/data/routes.ts`).
- `supabase/` — **Cơ sở dữ liệu & Serverless Backend** gồm 55+ file SQL Migration (`migrations/`), dữ liệu mẫu (`seed.sql`), kiểm thử bảo mật RLS (`tests/`) và 8 Supabase Edge Functions (`functions/`).
- `packages/shared/` — Không gian gói dùng chung (monorepo workspace).

## Lệnh chạy nhanh trên máy cục bộ
```bash
npm run dev:web   # Chạy server phát triển tại http://localhost:3000
npm run build     # Biên dịch bản production kiểm tra lỗi trước khi deploy
```

> Xem bản đồ đầy đủ 30 chức năng tại: `../docs/CHUAN_BI_BAO_VE/02_BAN_DO_MA_NGUON_VA_30_CHUC_NANG.md`
