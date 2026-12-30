# GHI CHÚ TIẾNG VIỆT — THƯ MỤC `apps/web/src/lib/` (KẾT NỐI API & NGHIỆP VỤ CHUNG)

Tầng trung gian nối giữa Frontend và Cơ sở dữ liệu Supabase:

- `data/routes.ts` — **TRÁI TIM BACKEND (158 tuyến API):** Định nghĩa toàn bộ ánh xạ từ đường dẫn REST (`/api/...`) sang hàm PostgreSQL RPC (`rpc(sb, ...)`) hoặc Supabase Edge Function (`goiHam(sb, ...)`).
- `supabase.ts` — Khởi tạo Supabase Client theo phiên Cookie của người dùng (`supabaseServer`) và quyền quản trị nội bộ (`supabaseAdmin`).
- `session.ts` — Bảo vệ trang nội bộ theo vai trò (`yeuCauDangNhap`) và hàm nạp dữ liệu đã xác thực (`layDuLieuXacThuc`, `taiTruoc`).
- `send.ts` — Hai hàm chuẩn `send()` và `call()` được mọi Client Component gọi khi gửi form/thao tác.
- `teaching-schedule-requests.ts` — Quy chuẩn 3 khung giờ dạy, danh sách 3 phòng học thật (`Phòng học 101/102/103`) + phương án dự phòng `Học Online` và tính giờ chạy đêm 18:00–22:00.
- `exam-progression.ts` — Logic xét đậu/trượt 2 phần Thi tốt nghiệp (Lý thuyết & Sa hình) và xếp thi lại khóa sau.
- `notification-link.ts` — Ánh xạ thông báo sang đúng đường dẫn màn hình đích khi người dùng bấm vào.
- `doc-so-tien.ts` — Hàm đọc số tiền sang chữ tiếng Việt cho hóa đơn PDF.
- Các file định nghĩa kiểu dữ liệu & định dạng: `admissions.ts`, `api.ts`, `cms.ts`, `dat.ts`, `exam.ts`, `groupa.ts`, `payments.ts`, `practice.ts`, `reports.ts`, `roles.ts`, `student.ts`, `teacher.ts`.
