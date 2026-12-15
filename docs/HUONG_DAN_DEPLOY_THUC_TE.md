# Hướng dẫn deploy thực tế và báo cáo kiểm toán

Lập ngày 15/12/2026, nhánh `feat/don-dep-va-sua-loi-ton-dong`. Bổ sung cho [DEPLOY_CHECKLIST.md](DEPLOY_CHECKLIST.md) (danh sách bấm từng dịch vụ). Tệp này gồm: (1) kết quả kiểm toán mã nguồn, (2) các bước tay theo thứ tự. **Chưa chạy gì lên Neon, Render, Vercel hay PayOS.**

## 1. Kết quả kiểm toán

| Hạng mục | Kết quả | Bằng chứng |
| --- | --- | --- |
| Dữ liệu mẫu tự ẩn trên production | Đạt | `DEMO` ([demo.ts:4](../apps/web/src/lib/demo.ts)) chỉ bật khi `NEXT_PUBLIC_DEMO=1`, hoặc khi `NODE_ENV` khác `production` và biến khác `0`. Build production không đặt biến: tìm "Ngọc Hân", "Nguyễn Văn Hòa" trong `.next/server` và `.next/static` chỉ thấy gói máy chủ `components`, không có trong trang dựng sẵn hay gói gửi cho trình duyệt. Nơi dùng `DEMO`: `(site)/page.tsx`, `components/demo-blocks.tsx` |
| `SEED_TEST_PASSWORD` | Đạt | Chỉ được đọc ở `apps/api/prisma/seed.ts` (tạo 5 tài khoản TEST khi có giá trị ≥ 12 ký tự) và hai file e2e `apps/web/e2e/auth.spec.ts`, `admissions.spec.ts`. Không có trong mã chạy của API/web. `.env.example` để trống. Dockerfile không đặt |
| 5 tài khoản TEST | Cần khóa tay | `admin@minhhuy.test`, `tuvan@minhhuy.test`, `ketoan@minhhuy.test`, `giaovien@minhhuy.test`, `test_hocvien@gmail.com` ([seed.ts:163-167](../apps/api/prisma/seed.ts)). Đã có script khóa an toàn ở bước 5 |
| `.env.example` API và web | Đạt | Đủ: Neon (`DATABASE_URL`), JWT (`JWT_SECRET`), `WEB_URL`, `TRUST_PROXY`, PayOS (3 biến), SMTP (4 biến), CCCD (2 khóa), `ADMIN_NOTIFY_EMAIL`, Turnstile (`TURNSTILE_SECRET_KEY`; web: `NEXT_PUBLIC_TURNSTILE_SITE_KEY`), `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_DEMO`. Mọi biến mã đọc (`process.env`) đều có trong file mẫu. Không có giá trị thật (chỉ chuỗi mẫu `postgresql://USER:PASSWORD@HOST/DBNAME`) |
| Build production web | Đạt | `NODE_ENV=production next build` không đặt `NEXT_PUBLIC_DEMO`, không có `.env.local`: thành công |
| Build production API | Đạt | `nest build` chạy với môi trường rỗng (`env -i`): thành công, API chỉ đọc biến lúc chạy |
| Kiểm tra chung | Đạt | build, lint 0 lỗi 0 cảnh báo, 31 unit, 349 API e2e, 26 Playwright |

Điểm cần biết:

- `NEXT_PUBLIC_*` được **đóng vào gói lúc build**. Đổi `NEXT_PUBLIC_DEMO`, `NEXT_PUBLIC_API_URL` hay khóa Turnstile công khai thì phải **Redeploy** web.
- API production **không khởi động** nếu thiếu `JWT_SECRET` (đây là hành vi mong muốn).
- Tắt `TURNSTILE_SECRET_KEY` trên production thì form đăng ký đóng; thiếu ba biến PayOS thì thanh toán online tắt; thiếu `SMTP_HOST` thì không gửi email.
- Chưa kiểm tra được: webhook PayOS thật (cách API trả lời lệnh gửi thử chưa thử), SMTP thật, Turnstile thật, tốc độ trên máy chủ thật, chạy `db:setup` trên database trống (máy này không có PostgreSQL cục bộ).

## 2. Bước thao tác tay (theo thứ tự)

Không dán khóa vào chat hay Git. Mọi giá trị điền trực tiếp trên trang quản trị của từng dịch vụ hoặc trong lệnh của bạn.

### Bước 0. Chuẩn bị

1. Bạn duyệt merge `feat/don-dep-va-sua-loi-ton-dong` vào `main` (tôi không tự merge).
2. Trên máy bạn chạy: `npm run build`, `npm run lint`, `npm test`, `npm run test:e2e` (cần API và database dev).
3. Tạo khóa mới cho production, không dùng lại khóa dev:

```bash
openssl rand -base64 48
```

dùng cho `JWT_SECRET`; và hai lần (mỗi lần một giá trị) cho `NATIONAL_ID_ENC_KEY`, `NATIONAL_ID_HMAC_KEY`:

```bash
openssl rand -base64 32
```

Cất `NATIONAL_ID_ENC_KEY` ở nơi an toàn: mất là mất CCCD đã lưu.

### Bước 1. Điền biến môi trường (`.env` hoặc bảng Environment)

- **Máy bạn (chỉ để chạy lệnh):** chép `apps/api/.env.example` thành `apps/api/.env`; không commit. Production **không dùng file**: khai báo từng biến trong Render/Railway (API) và Vercel (web).
- **API (Render):** `DATABASE_URL` (Neon Direct, tắt pooling, `sslmode=require`), `JWT_SECRET`, `WEB_URL` (https, không `/` cuối), `TRUST_PROXY=2`, 3 biến PayOS, 4 biến SMTP (nếu gửi email), 2 khóa CCCD, `ADMIN_NOTIFY_EMAIL`, `TURNSTILE_SECRET_KEY`. **Không đặt** `SEED_TEST_PASSWORD`, `CHECK_DATABASE_URL`.
- **Web (Vercel, Root Directory `apps/web`, Node 24):** `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_TURNSTILE_SITE_KEY`. **Không đặt** `NEXT_PUBLIC_DEMO` (hoặc đặt `0`) cho đến khi có dữ liệu thật thay thế mục B4 của [BANG_CHOT_NGHIEP_VU.md](BANG_CHOT_NGHIEP_VU.md).

### Bước 2. Neon (database production)

Làm đúng mục 1 của [DEPLOY_CHECKLIST.md](DEPLOY_CHECKLIST.md): tạo nhánh `production`, bật lưu lịch sử, tạo nhánh sao lưu, `npm run db:migrate`, `npm run db:setup` (có `SEED_TEST_PASSWORD` tạm, chỉ trong lệnh), nạp 600 câu, chạy seed lần hai không đặt `SEED_TEST_PASSWORD`. Log lần hai không được có dòng "Bỏ qua bộ đề". Không dùng `db push`, `migrate dev`, `migrate reset`.

### Bước 3. Dựng API và web

Làm mục 2 và mục 3 của DEPLOY_CHECKLIST. Sau khi có tên miền thật, quay lại sửa `WEB_URL` ở API rồi deploy lại. Kiểm tra `https://<api>/` trả lời và log không có lỗi `JWT_SECRET`.

### Bước 4. Đăng ký webhook PayOS

1. my.payos.vn, vào kênh thanh toán **thật**, lấy `Client ID`, `API Key`, `Checksum Key`; điền vào Render (không qua chat).
2. Ô **Webhook URL**: `https://<tên miền web>/api/payments/payos/webhook` (bắt buộc HTTPS). Bấm Lưu: PayOS gửi thử một yêu cầu. Nếu PayOS báo không xác nhận được, đọc log API trên Render rồi báo lại tôi (chưa kiểm tra cách API trả lời lệnh thử).
3. Tạo một giao dịch nhỏ thật, thanh toán: trạng thái ở `/admin/payments` phải đổi sang đã thanh toán và `/student/payments/result` hiện đúng. Hủy thử một giao dịch: trạng thái không được đổi thành đã thanh toán.
4. Webhook gửi lại cùng đơn không được tạo hai giao dịch hay hai lần cộng tiền (kiểm tra ở `/admin/payments`).

### Bước 5. Khóa tài khoản TEST

1. Đăng nhập `admin@minhhuy.test`, vào `/admin/users`, tạo tài khoản **Admin thật**. Đăng xuất, đăng nhập bằng Admin thật.
2. Xem trước (không ghi gì):

```bash
DATABASE_URL="<chuỗi Direct Neon production>" node scripts/khoa-tai-khoan-test.mjs
```

3. Thấy danh sách đúng 5 tài khoản thì khóa thật:

```bash
DATABASE_URL="<chuỗi Direct Neon production>" node scripts/khoa-tai-khoan-test.mjs --apply
```

[khoa-tai-khoan-test.mjs](../scripts/khoa-tai-khoan-test.mjs) mặc định chỉ xem trước; không đọc file `.env`; chỉ in tên máy chủ; từ chối chạy nếu chưa có ADMIN thật đang hoạt động; chỉ đặt `isActive=false` (không xóa). Chưa ghi `audit_logs`: nếu cần vết kiểm toán, khóa từng tài khoản ở `/admin/users` thay vì dùng script. Đã thử với địa chỉ giả để chắc rằng script không chạy được khi thiếu `DATABASE_URL` và không đụng Neon.

### Bước 6. Kiểm thử thật sau deploy

Làm mục 5 của DEPLOY_CHECKLIST: cookie có HttpOnly, Secure, SameSite=Lax; sai mật khẩu 6 lần từ hai mạng (đúng `TRUST_PROXY`); mỗi vai trò đăng nhập một lần chỉ thấy đúng menu; gửi một form đăng ký thật qua Turnstile và xác nhận email thông báo đến `ADMIN_NOTIFY_EMAIL`; xác nhận trang chủ **không** hiện giáo viên, đánh giá, "98%" mẫu.

### Quay lui

Web: Vercel, Promote bản trước. API: Render, Rollback. Database: khôi phục từ nhánh sao lưu Neon; migration không tự đảo ngược.
