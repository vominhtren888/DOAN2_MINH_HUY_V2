# BẮT ĐẦU TẠI ĐÂY: gói bàn giao để làm lại đồ án trên Supabase

Đây là bản sao toàn bộ dự án **Hệ thống website và quản lý đào tạo lái xe ô tô Minh Huy (Đồ án 2)**, đã loại khóa bí mật và file sinh ra khi build. Mở thư mục này như một thư mục mới và làm theo [KE-HOACH-SUPABASE.md](KE-HOACH-SUPABASE.md).

## Thông tin quan trọng nhất

**Dự án là gì:** website công khai + cổng quản lý đào tạo cho trung tâm lái xe Minh Huy. **Chỉ hạng B và C1** (không A1, A).

**Năm vai trò, không thêm bớt:** `ADMIN`, `CONSULTANT`, `ACCOUNTANT`, `TEACHER`, `STUDENT`. Giáo viên chỉ thấy học viên được phân công; học viên chỉ thấy dữ liệu của mình; phân quyền kiểm theo từng bản ghi và phải có test truy cập chéo ID.

**Học phí (đã chốt):** B 16.500.000đ (số sàn và số tự động cùng giá), C1 18.500.000đ (chỉ số sàn, gồm 1 giờ sa hình). Luôn **2 đợt** (50% mỗi đợt). Hồ sơ giữ giá đã chốt lúc đăng ký (`registrations.feeSchedule`, BR26).

**Luật kích hoạt (BR28):** học viên chưa đóng đủ **Đợt 1** thì mọi trang học tập bị khóa và bị đưa về `/student/payments` (banner "chờ kích hoạt"); đóng đủ thì mở ngay.

**Thanh toán:** PayOS (VietQR). Webhook `POST /api/payments/payos/webhook`; đối soát chủ động `POST /api/payments/payos/sync/:orderCode` dùng chung một hàm ghi nhận với webhook nên không cộng trùng. Số tiền luôn do server tính. PayOS tối thiểu 2.000đ.

**Thi thử:** B 30 câu/20 phút/đạt 27; C1 35 câu/22 phút/đạt 32. Bộ 600 câu dùng chung, B 20 bộ đề, C1 18 bộ đề. Kết quả chỉ "Đậu" hoặc "Thi lại".

**Dữ liệu cá nhân:** CCCD mã hóa AES-256-GCM, chỉ ADMIN xem đủ (mỗi lần xem ghi audit). Form phải có ô đồng ý xử lý dữ liệu.

**Quy tắc cứng:** không bịa số liệu, ảnh, đánh giá, giấy phép, dữ liệu DAT (thiếu thì ẩn mục đó); nội dung pháp luật chưa đối chiếu ghi **CHỜ XÁC MINH**; code khác V2 thì ghi nhận và hỏi, không tự chọn. DAT nằm trong phạm vi nhưng **chưa chốt nhà cung cấp**, không giả định có API hay GPS.

## Thứ tự đọc

1. [docs/Minh_Huy_File_Chot_Trien_Khai_v2.md](docs/Minh_Huy_File_Chot_Trien_Khai_v2.md): nguồn nghiệp vụ chuẩn (V2).
2. [docs/BUSINESS_RULES.md](docs/BUSINESS_RULES.md): quyết định chốt thêm BR01 đến BR28.
3. [docs/BANG_CHOT_NGHIEP_VU.md](docs/BANG_CHOT_NGHIEP_VU.md), [docs/KE-HOACH.md](docs/KE-HOACH.md).
4. [docs/DATABASE.md](docs/DATABASE.md), [docs/ERD.md](docs/ERD.md), `apps/api/prisma/schema.prisma` (53 model, nguồn để chuyển sang SQL).
5. [docs/PROGRESS.md](docs/PROGRESS.md): hiện trạng từng phần. `docs/MINH_HUY_SCOPE.md` là bản cũ, không dùng.
6. [CLAUDE.md](CLAUDE.md) và `.claude/skills/` (`minh-huy-domain`, `payos-integration`): quy chuẩn làm việc, viết lại cho dự án mới theo mục 1 và 8 của kế hoạch.

## Có gì trong thư mục

| Đường dẫn | Nội dung | Dùng cho Supabase |
| --- | --- | --- |
| `apps/web` | Next.js + Tailwind, 85 trang, Playwright e2e | **Giữ nguyên giao diện**, chỉ thay lớp truy cập dữ liệu |
| `apps/api` | NestJS + Prisma (module, service, 364 test e2e) | **Chỉ để tham khảo** khi viết lại thành SQL/RPC/Edge Function; không đưa vào dự án mới |
| `apps/api/prisma` | `schema.prisma`, 11 migration SQL | Nguồn chuyển schema |
| `packages/shared` | Hằng số, kiểu dùng chung | Giữ |
| `scripts` | Nạp học viên, giáo viên, 600 câu hỏi, đặt mật khẩu test, tạo học viên demo PayOS, xuất báo cáo | Viết lại cho Supabase |
| `docs` | Toàn bộ tài liệu, báo cáo Word, slide, ảnh chụp | Giữ |
| `memory` | Ghi chú quyết định của người dùng (nguồn dữ liệu, quyết định 09/12, không dùng Neon...) | Đọc để hiểu bối cảnh |

## Việc bạn phải tự làm (tôi cố ý không sao chép)

- **Không có file `.env` nào trong gói.** Tự tạo từ `.env.example`. Biến cần có (tên, theo `.env.example` của hai app): web `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `NEXT_PUBLIC_DEMO`; API `DATABASE_URL`, `JWT_SECRET`, `WEB_URL`, `PORT`, `NODE_ENV`, `TRUST_PROXY`, `PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `ADMIN_NOTIFY_EMAIL`, `NATIONAL_ID_ENC_KEY`, `NATIONAL_ID_HMAC_KEY`, `TURNSTILE_SECRET_KEY`, `SEED_TEST_PASSWORD`, `CHECK_DATABASE_URL`. Trên Supabase các khóa này vào Supabase secrets, riêng `NEXT_PUBLIC_SUPABASE_URL` và khóa `anon` mới được vào web.
- **Giữ `NATIONAL_ID_ENC_KEY` cũ** nếu muốn mang CCCD đã mã hóa sang; mất khóa là mất CCCD.
- Chưa chạy `npm install` (không có `node_modules`). Cần Node.js 24.
- Thư mục có **tên, năm sinh và email học viên thật** (`docs/DANH_SACH_TAI_KHOAN_HOC_VIEN.md`, `scripts/import-hoc-vien-khoa-231-232-234.mjs`, `scripts/data`). **Không đưa lên Git công khai hay gửi cho người khác.** Trước khi tạo repo mới, xóa hoặc thay bằng dữ liệu giả.

## Hiện trạng lúc xuất (16/12/2026)

- Dự án gốc chạy PostgreSQL cục bộ (đã bỏ Neon từ 16/12/2026), có 364 test API, build và lint qua.
- Nhánh `feat/doi-soat-payos` (đối soát chủ động PayOS, tự lặp 5 giây) **chưa merge vào `main`** và chưa được thử trọn vẹn trên trình duyệt với PayOS thật; bản trong gói là bản trên nhánh này.
- Học viên demo `demo_payos@gmail.com` (Đợt 1 = 2.000đ) chỉ có trong DB cục bộ, không nằm trong gói; tạo lại bằng `scripts/tao-hoc-vien-demo-payos.mjs`.
- Nội dung pháp luật còn mục **CHỜ XÁC MINH**; xem [docs/DANH_SACH_CHO_XAC_MINH.md](docs/DANH_SACH_CHO_XAC_MINH.md). Nhà cung cấp DAT chưa chốt.
