# GHI CHÚ TIẾNG VIỆT — THƯ MỤC `apps/web/src/components/` (THÀNH PHẦN GIAO DIỆN)

Chứa các thành phần giao diện React tái sử dụng trên toàn hệ thống:

- `portal/` — **Khung & thành phần cho 3 cổng nội bộ (Học viên, Giáo viên, Admin):**
  - `shell.tsx`, `topbar.tsx`, `menu-chuc-nang.tsx` — Thanh điều hướng trái (Sidebar), thanh trên cùng và bộ đếm đơn chờ duyệt.
  - `notifications.tsx`, `notification-actions.tsx` — Chuông thông báo, nút *Đánh dấu đã đọc tất cả*, hiện/ẩn mật khẩu trong thông báo.
  - `admin-schedule-requests.tsx` — Giao diện kiểm tra điều kiện 4 chiều & duyệt đơn đăng ký lịch dạy (3 phòng học thật + dự phòng Học Online).
  - `eligibility.tsx`, `eligibility-donut.tsx` — Bảng & biểu đồ kiểm tra 4 điều kiện dự thi.
  - `dat.tsx`, `dat-bulk-import.tsx` — Nhập tay & nhập Excel hàng loạt dữ liệu chạy DAT.
  - `payments.tsx`, `payment-actions.tsx` — Thanh toán PayOS, thu tiền mặt & xem phiếu thu.
  - `charts.tsx` — Các biểu đồ báo cáo quản trị (Recharts).
- `student/` — **Thành phần riêng cho Học viên:**
  - `groupa.tsx` — Form đặt lịch tập thêm sa hình, đồng hồ đếm ngược 15 phút & nút thanh toán PayOS tự đồng bộ mỗi 4 giây.
  - `progress-charts.tsx` — Biểu đồ tiến độ học tập cá nhân.
  - `question.tsx` — Giao diện câu hỏi trắc nghiệm lý thuyết kèm biển báo.
- Các file ngoài cùng (`site-chrome.tsx`, `course-page.tsx`, `turnstile.tsx`, `carousel.tsx`...) — Giao diện trang công khai & widget chống bot Cloudflare Turnstile.
