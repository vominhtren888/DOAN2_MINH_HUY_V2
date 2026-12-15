# Danh sách bước deploy (bạn tự bấm)

Kiến trúc: trình duyệt → **Vercel** (web Next.js, tên miền thật) → rewrite `/api/*` → **Render/Railway** (API NestJS, Docker) → **Neon** (PostgreSQL). Cookie đăng nhập thuộc tên miền web nhờ rewrite.

Không dán khóa vào chat hay Git. Mọi giá trị dưới đây điền trực tiếp trên trang quản trị của từng dịch vụ.

## 0. Trước khi bắt đầu

- [ ] Nhánh cần deploy đã được duyệt và merge vào `main` (`feat/production-deploy` và `feat/admissions` đã vào `main`).
- [ ] Máy bạn chạy qua: `npm run build`, `npm run lint`, `npm test`, `npm run test:e2e`.
- [ ] Tạo khóa mới cho production (không dùng lại khóa dev): `openssl rand -base64 48` cho `JWT_SECRET`.

## 1. Neon

- [ ] Tạo branch `production` (hoặc project riêng). Lấy chuỗi kết nối **Direct** (tắt Connection pooling), có `sslmode=require`.
- [ ] Bật sao lưu: Settings > **History retention** (point-in-time restore), chọn số ngày theo gói (gói Free chỉ 1 ngày).
- [ ] Trước mỗi lần migrate: tạo branch sao lưu từ `production` (Branches > Create branch, tên `backup-YYYYMMDD`).
- [ ] Chạy migration từ máy bạn, đặt biến chỉ trong lệnh này, không ghi vào file:

```bash
DATABASE_URL="<chuỗi Direct của Neon production>" npm run db:migrate
```

- [ ] Seed danh mục và tạo Admin tạm, chạy trên database production còn trống. Biến `SEED_TEST_PASSWORD` (từ 12 ký tự, đặt mới, không dùng lại mật khẩu dev) chỉ nằm trong lệnh này; nó tạo 5 tài khoản `TEST` và 30 câu `[TEST]`:

```bash
DATABASE_URL="<chuỗi Direct của Neon production>" SEED_TEST_PASSWORD="<mật khẩu tạm>" npm run db:setup
```

- [ ] Nạp bộ 600 câu hỏi (chạy ở thư mục gốc). Script tắt luôn các câu `[TEST]` vừa tạo. Ảnh câu hỏi đã nằm trong `apps/web/public/images`, đi theo web:

```bash
npx prisma db execute --file scripts/data/import_600_questions.sql --url "<chuỗi Direct của Neon production>"
```

- [ ] Chạy seed lần nữa, **không** đặt `SEED_TEST_PASSWORD`, để tạo cấu hình đề và bộ đề (B 20 đề, C1 18 đề). Log không được có dòng "Bỏ qua bộ đề":

```bash
DATABASE_URL="<chuỗi Direct của Neon production>" npm run db:setup
```

- [ ] Sau khi web chạy (mục 3): đăng nhập `admin@minhhuy.test`, vào `/admin/users` tạo tài khoản Admin thật. Đăng xuất, đăng nhập bằng Admin thật, khóa cả 5 tài khoản TEST.
- [ ] Nếu production tách nhánh Neon từ database dev (đã có sẵn dữ liệu) thay vì database trống: bỏ 2 bước seed và nạp câu hỏi ở trên, dùng Admin sẵn có để tạo Admin thật, rồi khóa mọi tài khoản TEST.

`prisma migrate deploy` chỉ áp migration đã commit, không reset, không tạo migration mới. Không dùng `migrate dev` hay `db push` trên production.

## 2. API trên Render (hoặc Railway)

- [ ] New > **Web Service** > kết nối repo GitHub, nhánh `main`.
- [ ] Runtime: **Docker**. Dockerfile path: `apps/api/Dockerfile`. Docker build context: `.` (thư mục gốc repo).
- [ ] Health check path: `/` (API trả lời ở gốc).
- [ ] Environment (Render tự cấp `PORT`):

| Biến | Giá trị |
| --- | --- |
| `DATABASE_URL` | Chuỗi Direct Neon production |
| `JWT_SECRET` | Khóa mới, từ 32 ký tự |
| `WEB_URL` | `https://<tên miền web>` không có `/` cuối |
| `TRUST_PROXY` | `2` (Vercel + proxy Render) |
| `PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY` | Khóa kênh thanh toán **thật** trên my.payos.vn |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` | Nếu gửi email |
| `NATIONAL_ID_ENC_KEY`, `NATIONAL_ID_HMAC_KEY`, `ADMIN_NOTIFY_EMAIL`, `TURNSTILE_SECRET_KEY` | Bắt buộc cho form đăng ký khóa học. Khóa CCCD tạo bằng `openssl rand -base64 32`, cất kỹ: mất `NATIONAL_ID_ENC_KEY` là mất CCCD đã lưu |

- [ ] Không đặt `SEED_TEST_PASSWORD`, `CHECK_DATABASE_URL`. `NODE_ENV=production` đã có trong image.
- [ ] Deploy, mở `https://<api>.onrender.com/`: phải trả lời, log không có lỗi `JWT_SECRET`.
- [ ] Gói Free của Render ngủ sau 15 phút không dùng: webhook PayOS có thể chậm lần đầu. Dùng gói trả phí cho production.

Railway: New Project > Deploy from GitHub > Settings > Builder **Dockerfile**, đường dẫn `apps/api/Dockerfile`, root `/`; cùng bảng biến trên; Networking > Generate Domain.

## 3. Web trên Vercel

- [ ] Add New > Project > chọn repo. **Root Directory**: `apps/web`. Framework: Next.js (tự nhận). Build/Install command để mặc định.
- [ ] Settings > General > Node.js Version: **24.x** (repo yêu cầu Node ≥ 24).
- [ ] Environment Variables (Production): `NEXT_PUBLIC_API_URL` = `https://<api>.onrender.com` (không `/` cuối); `NEXT_PUBLIC_TURNSTILE_SITE_KEY`.
- [ ] Deploy. Đổi biến `NEXT_PUBLIC_*` thì phải **Redeploy** mới có hiệu lực.
- [ ] Settings > Domains: thêm tên miền thật, trỏ DNS theo hướng dẫn của Vercel. Đặt một tên chính (ví dụ `www`), tên còn lại chuyển hướng về.
- [ ] Quay lại Render, sửa `WEB_URL` đúng tên miền chính, deploy lại API.

## 4. PayOS

- [ ] my.payos.vn > kênh thanh toán > **Webhook URL**: `https://<tên miền web>/api/payments/payos/webhook` (bắt buộc HTTPS). Bấm Lưu: PayOS gửi thử tới URL này. Nếu PayOS báo không xác nhận được, xem log API trên Render (cách API trả lời lệnh gửi thử chưa được kiểm tra).
- [ ] Tạo 1 giao dịch nhỏ thật, thanh toán, kiểm tra: trạng thái trong `/admin/payments` đổi sang đã thanh toán, trang `/student/payments/result` hiện đúng.
- [ ] Hủy thử 1 giao dịch: trạng thái không đổi thành đã thanh toán.

## 5. Kiểm tra sau deploy

- [ ] Đăng nhập trên tên miền thật. DevTools > Application > Cookies: cookie phiên có **HttpOnly**, **Secure**, **SameSite=Lax**.
- [ ] Sai mật khẩu 6 lần liên tiếp từ 2 mạng khác nhau: chỉ mạng thử bị chặn (xác nhận `TRUST_PROXY` lấy đúng IP). Nếu mọi người bị chặn chung thì `TRUST_PROXY` sai số proxy.
- [ ] Mỗi vai trò đăng nhập thử một lần, chỉ thấy đúng menu (xem [USER_GUIDE.md](USER_GUIDE.md)).
- [ ] Đã có Admin thật, mọi tài khoản TEST (`@minhhuy.test`, `test_hocvien@gmail.com`) đã khóa (mục 1).

## Quay lui

- Web: Vercel > Deployments > bản trước > **Promote to Production**.
- API: Render > Events > bản trước > **Rollback**.
- Database: Neon > Branches > khôi phục từ branch `backup-YYYYMMDD` hoặc point-in-time. Migration không tự đảo ngược.

## Dữ liệu mẫu trên web

- Trước khi mở cho khách thật: **không** đặt `NEXT_PUBLIC_DEMO=1` (giáo viên, đánh giá, số liệu trong `apps/web/src/lib/demo.ts` là bịa cho bản demo).
