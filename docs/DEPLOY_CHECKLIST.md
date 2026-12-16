# Danh sách bước deploy (kiến trúc Supabase + Vercel)

Kiến trúc: trình duyệt → **Vercel** (Next.js App Router + Route Handlers phía server cho nhập Excel/CSV DAT và xuất báo cáo Excel) → **Supabase Free, vùng Singapore (`ap-southeast-1`)** (PostgreSQL + RLS 54 bảng + RPC + Auth `@supabase/ssr` + Edge Functions + Realtime + `pg_cron`) + **Resend** (gửi email qua HTTP trong Edge Function) + **PayOS** (webhook gọi thẳng Edge Function).

Không dán khóa vào chat hay Git. Mọi giá trị bí mật điền trực tiếp trên trang quản trị của Supabase và Vercel.

> **Lưu ý gói Free (KE-HOACH-SUPABASE mục 7 & 10):** Gói Supabase Free (Singapore) chỉ dùng cho **mục tiêu demo đồ án** (dự án có thể tự tạm dừng khi lâu không có truy cập và có giới hạn băng thông/thời gian Edge Function). **Không** đưa dữ liệu học viên thật lên gói Free; trước ngày demo cần mở lại dự án kiểm tra trạng thái hoạt động.

## 0. Trước khi bắt đầu

- [ ] Người dùng đã duyệt tạo/cập nhật dự án Supabase Cloud và merge nhánh phát triển vào `main`.
- [ ] Repo Git của `export-supabase/` đã có remote GitHub (Vercel deploy từ repo này; push chính repo này, không push repo bọc ngoài).
- [ ] Máy cục bộ chạy đạt toàn bộ:
  - `npx supabase test db` (bộ test `pgTAP` 54 bảng & RPC đạt 100%)
  - `npm run lint`
  - `npm run build`
  - `npm run test:e2e`
- [ ] Sinh bộ khóa mới riêng cho môi trường deploy (không dùng lại khóa dev):
  - `openssl rand -base64 32` cho `NATIONAL_ID_ENC_KEY` (cất bản sao lưu an toàn tách khỏi DB: mất khóa này là mất toàn bộ CCCD đã mã hóa).
  - `openssl rand -base64 32` cho `NATIONAL_ID_HMAC_KEY`.
- [ ] Đảm bảo trong Git không có `.env*` (trừ `.env.example`) và không có dữ liệu học viên thật.

## 1. Supabase Cloud (Gói Free — vùng Singapore `ap-southeast-1`)

- [ ] Tạo dự án trên Supabase Dashboard, chọn Region **Southeast Asia (Singapore)**, lưu `<ref>` (Project Reference ID) và mật khẩu database ở trình quản lý mật khẩu.
- [ ] Trước mỗi đợt đẩy migration mới lên dự án đã có dữ liệu: chụp bản sao lưu bằng `pg_dump` (vì gói Free không có Point-in-Time Recovery):

```bash
pg_dump "<chuỗi kết nối Direct/Session Pooler>" --format=custom --file="backup-$(date +%Y%m%d).dump"
```

- [ ] Liên kết thư mục dự án và đẩy toàn bộ migration SQL (54 bảng, 28 enum, RLS policies, RPC, view công khai, trigger bất biến):

```bash
npx supabase link --project-ref <ref>
npx supabase db push
```

- [ ] Kiểm tra bảo mật schema trên Supabase Dashboard / SQL Editor:
  - `SELECT count(*) FROM pg_tables WHERE schemaname = 'public' AND NOT rowsecurity;` phải trả `0`.
  - Bật **Custom Access Token Hook**: vào **Authentication > Hooks (Postgres)** → bật hook `Customize Access Token (JWT) Claims` trỏ tới hàm `public.custom_access_token_hook`.
  - Vào **Authentication > Attack Protection**: bật **Cloudflare Turnstile** và điền khóa bí mật Turnstile.
  - Vào **Authentication > Sign In / Providers**: chỉ bật Email + Password; tắt tự đăng ký công khai nếu vận hành theo BR01/BR25 (Admin cấp tài khoản và đặt lại mật khẩu; không dùng Google OAuth cho học viên theo BR09).
- [ ] Nạp dữ liệu danh mục chuẩn bằng `npx supabase db push --include-seed` (`db push` không kèm cờ này sẽ **không** chạy `seed.sql`; tài khoản `[TEST]` trong seed chưa có tài khoản Auth nên chưa đăng nhập được) (hạng B 16.500.000đ, hạng C1 18.500.000đ, 2 đợt đóng, mốc DAT chuẩn BR08, thiết lập trung tâm, 600 câu hỏi, 20 bộ đề B, 18 bộ đề C1).
- [ ] Tạo tài khoản `ADMIN` thật qua Dashboard / Edge Function quản trị, đăng nhập kiểm tra rồi **khóa (`ban`) toàn bộ tài khoản `[TEST]`** (`@minhhuy.test`, `test_hocvien@gmail.com`).

## 2. Supabase Edge Functions, Secrets & Resend

- [ ] Khai báo Secrets cho Edge Functions (trên **Edge Functions > Secrets** hoặc dùng `npx supabase secrets set` trên máy, không lưu vào file):

| Tên Secret | Mục đích |
| --- | --- |
| `PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY` | Khóa kênh thanh toán trên `my.payos.vn` (dùng cho `payos-create-link`, `payos-webhook`, `payos-sync`) |
| `RESEND_API_KEY` | Khóa gọi HTTP API của **Resend** để gửi email thông báo/biên nhận/nhắc hạn |
| `EMAIL_FROM` | Địa chỉ người gửi đã xác thực domain trên Resend. Thiếu `RESEND_API_KEY` hoặc `EMAIL_FROM` thì không gửi thư, hàng chờ bị đánh dấu `SKIPPED` |
| `CRON_SECRET` | Chuỗi ngẫu nhiên (`openssl rand -hex 32`) để `pg_cron` gọi `reminders-cron` và `send-email-resend`; **trùng** với `cron_secret` trong Vault |
| `ENVIRONMENT` | Đặt đúng chữ `production`. Nếu thiếu, và thiếu cả `TURNSTILE_SECRET_KEY`, form công khai sẽ **bỏ qua Turnstile** |
| `NATIONAL_ID_ENC_KEY`, `NATIONAL_ID_HMAC_KEY` | Khóa AES-256-GCM (32 byte base64) và HMAC-SHA256 cho CCCD (BR24) |
| `TURNSTILE_SECRET_KEY` | Xác thực Cloudflare Turnstile ở các form công khai (đăng ký khóa học, tư vấn) |
| `WEB_URL` | `https://<tên-miền-web>` (không có dấu `/` ở cuối) |

- [ ] Câu lệnh mẫu (người dùng tự điền giá trị, chạy ở Terminal riêng; dấu cách đầu dòng để zsh có `HIST_IGNORE_SPACE` không lưu lịch sử). `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` Supabase tự cấp cho Edge Function, không cần đặt:

```bash
 npx supabase secrets set --project-ref <ref> \
  ENVIRONMENT=production \
  WEB_URL= \
  RESEND_API_KEY= EMAIL_FROM= \
  CRON_SECRET= \
  PAYOS_CLIENT_ID= PAYOS_API_KEY= PAYOS_CHECKSUM_KEY= \
  NATIONAL_ID_ENC_KEY= NATIONAL_ID_HMAC_KEY= \
  TURNSTILE_SECRET_KEY=
```

- [ ] Nạp Vault trong **SQL Editor** (tự thay hai chỗ `<...>`, không lưu vào file). Thiếu hai dòng này thì `pg_cron` vẫn tạo thông báo trong web nhưng không gọi gửi email:

```sql
select vault.create_secret('https://<ref>.supabase.co/functions/v1/reminders-cron', 'reminders_cron_url');
select vault.create_secret('<giá trị CRON_SECRET ở trên>', 'cron_secret');
```

- [ ] Deploy toàn bộ Edge Functions lên dự án `<ref>` (`config.jsonc` đặt `verify_jwt = false` cho `payos-webhook`, `public-admissions`, `reminders-cron`, `send-email-resend`; kiểm lại trên Dashboard sau khi deploy):
  - Đảm bảo `payos-webhook` tắt kiểm JWT (`verify_jwt = false` trong cấu hình hàm hoặc cờ `--no-verify-jwt`) vì PayOS gọi bằng chữ ký HMAC chứ không gửi Supabase JWT:

```bash
npx supabase functions deploy --project-ref <ref>
npx supabase functions deploy payos-webhook --no-verify-jwt --project-ref <ref>
```

- [ ] Bật Realtime cho bảng `public.payments` và `public.notifications` (**Database > Publications > `supabase_realtime`**) để màn hình học phí và chuông thông báo cập nhật tức thì dưới RLS.
- [ ] Bật `pg_cron` và `pg_net` (**Database > Extensions**) cho lịch nhắc tự động (BR18: lịch thực hành 24 giờ tới, hạn học phí đợt 2 trước 10 ngày và 3 ngày; bảng `reminder_logs` chặn gửi trùng).

## 3. Web trên Vercel (Next.js + Route Handlers tác vụ nặng)

- [ ] **Add New > Project** trên Vercel → chọn repo GitHub.
  - **Root Directory**: `apps/web`.
  - **Framework Preset**: Next.js.
  - **Settings > General > Node.js Version**: **24.x**.
- [ ] Khai báo **Environment Variables (Production)** trên Vercel:

| Biến | Phạm vi | Giá trị |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Trình duyệt & Server | `https://<ref>.supabase.co` (không có `/` cuối) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Trình duyệt & Server | Khóa `anon` (publishable) của dự án Supabase |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | Trình duyệt & Server | Site key công khai của Cloudflare Turnstile |
| `SUPABASE_SERVICE_ROLE_KEY` | **Chỉ Server** (tuyệt đối không có `NEXT_PUBLIC_`) | Dùng riêng cho 2 Next.js Route Handlers `/api/dat/import` và `/api/reports/export` sau khi đã xác thực phiên SSR |
| `NATIONAL_ID_ENC_KEY` | **Chỉ Server** (tuyệt đối không có `NEXT_PUBLIC_`) | Cùng khóa AES-256-GCM 32 byte base64 ở mục 2 để `ADMIN` xuất báo cáo có CCCD đầy đủ và bắt buộc ghi `audit_logs` (BR24) |

- [ ] **Không** đặt `NEXT_PUBLIC_DEMO=1` khi mở cho người dùng thật (tránh hiện số liệu/đánh giá mẫu trong `apps/web/src/lib/demo.ts`).
- [ ] Bấm **Deploy** (mỗi khi sửa biến `NEXT_PUBLIC_*` phải **Redeploy** mới có hiệu lực).
- [ ] **Settings > Domains**: gắn tên miền chính thức, trỏ DNS theo hướng dẫn Vercel, rồi cập nhật lại secret `WEB_URL` bên Supabase khớp tên miền chính.

## 4. PayOS Webhook

- [ ] Đăng nhập `my.payos.vn` > Kênh thanh toán > **Webhook URL**:

```text
https://<ref>.supabase.co/functions/v1/payos-webhook
```

- [ ] Bấm **Lưu / Kiểm tra**: PayOS gửi payload thử (đơn không tồn tại) tới Edge Function; hàm xác thực chữ ký và trả HTTP **200** mà không thay đổi số liệu (không bỏ qua cứng `orderCode = 123`).
- [ ] Khi được người dùng cho phép kiểm thử giao dịch thật: tạo 1 đơn tối thiểu, thanh toán và xác nhận:
  - `ghi_nhan_da_tra` chỉ cộng đúng 1 lần dù cả `payos-webhook` và `payos-sync` cùng chạy.
  - Học viên đóng đủ Đợt 1 mở khóa ngay các trang học tập (BR27, không có độ trễ cache).
  - Hủy thử 1 giao dịch chờ: trạng thái không chuyển sang `PAID`.

## 5. Kiểm tra sau deploy

- [ ] Đăng nhập thử đủ 5 vai trò (`ADMIN`, `CONSULTANT`, `ACCOUNTANT`, `TEACHER`, `STUDENT`); chọn sai cổng đăng nhập phải báo lỗi và đăng xuất phiên tạm.
- [ ] DevTools > Application > Cookies: phiên `@supabase/ssr` hoạt động trên HTTPS, không rò rỉ `service_role` ở bundle hay Network tab.
- [ ] Kiểm tra 2 Next.js Route Handlers tác vụ nặng:
  - `POST /api/dat/import`: chỉ `ADMIN` gọi được; nhập file `.xlsx`/`.csv` tạo `dat_import_jobs`, `dat_raw_records` (bất biến), `dat_sessions` và `audit_logs`.
  - `GET /api/reports/export`: `CONSULTANT`, `ACCOUNTANT`, `TEACHER` xuất file Excel có CCCD bị che dạng `079200******` (`ACCOUNTANT` không có ngày sinh); chỉ `ADMIN` xuất CCCD đầy đủ và có dòng `EXPORT_REPORT_WITH_NATIONAL_ID` trong `audit_logs` (BR24).
- [ ] Kiểm tra email Resend gửi thành công từ Edge Function và không gửi lặp (`reminder_logs`).
- [ ] Xác nhận lại toàn bộ tài khoản `[TEST]` đã bị khóa (`ban`).

## Quay lui

- **Web & Route Handlers**: Vercel > **Deployments** > chọn bản ổn định trước > **Promote to Production**.
- **Edge Functions**: checkout commit ổn định trước và chạy lại `npx supabase functions deploy --project-ref <ref>`.
- **Database**: migration SQL không tự đảo ngược; khôi phục từ file `backup-YYYYMMDD.dump` đã chụp ở mục 1 hoặc viết migration bù trừ mới (không sửa migration đã commit).
