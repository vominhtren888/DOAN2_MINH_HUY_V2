# GHI CHÚ TIẾNG VIỆT — THƯ MỤC `export-supabase/supabase/` (CƠ SỞ DỮ LIỆU & EDGE FUNCTIONS)

Chứa toàn bộ mã nguồn **Cơ sở dữ liệu PostgreSQL** và **8 hàm Serverless Edge Functions** triển khai trên Supabase Cloud (`ykcgyjchlwgnujrquyau.supabase.co`):

- `migrations/` — **55+ file SQL Migration** xây dựng tuần tự:
  - **56 bảng dữ liệu** đặt tên tiếng Việt không dấu (`ho_so_dang_ky`, `ghi_danh`, `lop_hoc`, `lich_ly_thuyet`, `lich_thuc_hanh`, `phien_chay_dat`, `dang_ky_tap_them`, `ky_thi`, `dang_ky_du_thi`, `giao_dich_thanh_toan`, `thong_bao`...).
  - **139 chính sách bảo mật RLS** cô lập tuyệt đối dữ liệu giữa Học viên, Giáo viên và Admin.
  - **242 hàm PostgreSQL RPC** xử lý trọn vẹn nghiệp vụ có giao dịch ACID & khóa chống trùng (`pg_advisory_xact_lock`, `FOR UPDATE`).
- `seed.sql` — Dữ liệu khởi tạo nền (hạng GPLX B/C1, ngân hàng câu hỏi, cấu hình hệ thống).
- `tests/` — Kiểm thử tự động bằng SQL xác minh 100% bảng đã bật RLS (`01_schema_and_rls_enabled.sql`) và chặn lỗ hổng IDOR (`02_idor_student_teacher.sql`).
- `functions/` — **8 Supabase Edge Functions (chạy trên Deno):**
  - `public-admissions/` — Xử lý đăng ký hồ sơ công khai: kiểm tra Turnstile, mã hóa CCCD & băm HMAC chống trùng.
  - `xem-cccd/` — Giải mã CCCD chỉ dành cho Admin và ghi nhật ký thao tác.
  - `admin-users/` — Tạo, khóa/mở khóa và đặt lại mật khẩu tài khoản qua Supabase Auth Admin.
  - `payos-create-link/` — Tạo liên kết thanh toán VietQR PayOS (học phí & tập thêm sa hình 15 phút).
  - `payos-webhook/` — Nhận webhook trực tiếp từ PayOS khi tiền về để tự gạch nợ & lên thời khóa biểu.
  - `payos-sync/` — Đồng bộ trạng thái đơn PayOS khi người dùng mở trang chờ.
  - `send-email-resend/` — Gửi email thông báo qua Resend API.
  - `reminders-cron/` — Gửi nhắc nhở định kỳ (học phí, lịch thi).
