# GHI CHÚ TIẾNG VIỆT — THƯ MỤC `apps/web/src/app/` (GIAO DIỆN & API)

Thư mục này sử dụng cơ chế định tuyến theo thư mục của **Next.js App Router** (tên thư mục = đường dẫn URL trên trình duyệt):

- `(site)/` — **Frontend Khách vãng lai** (công khai, không cần đăng nhập): Trang chủ, Khóa học Hạng B/C1, Học phí, Lịch khai giảng, Đăng ký online (`/dang-ky`), Tra cứu hồ sơ (`/tra-cuu`), Thi thử công khai (`/thi-thu`), Tin tức, Hỏi đáp, Liên hệ.
- `login/` — **Frontend Dùng chung:** Màn hình đăng nhập 4 vai trò.
- `account/password/` — **Frontend Dùng chung:** Đổi mật khẩu & gửi yêu cầu cấp lại mật khẩu.
- `student/` — **Frontend Cổng Học viên:** Tổng quan (`dashboard`), Khóa học (`courses`), Tiến độ & DAT (`progress`), Thời khóa biểu (`schedule`), Lịch thi (`exam-schedule`), Thi thử 20 bộ đề (`exams`), Đăng ký tập thêm sa hình (`extra-practice`), Học phí PayOS (`payments`), Thông báo (`notifications`).
- `teacher/` — **Frontend Cổng Giáo viên:** Tổng quan (`dashboard`), Học viên phụ trách (`students`), Thời khóa biểu tuần (`schedule`), Đăng ký lịch dạy (`schedule-requests`), Lịch bận/Xin nghỉ (`availability`), Nhập DAT (`dat`), Thông báo (`notifications`).
- `admin/` — **Frontend Cổng Quản trị viên (12 phân hệ):** Tổng quan (`page.tsx`), Hồ sơ đăng ký (`registrations`), Học viên (`students`), Giáo viên (`teachers`), Phân công GV Excel (`assignments`), Khóa học (`courses`), Duyệt lịch dạy (`schedule-requests`), Duyệt tập thêm sa hình (`extra-practice-requests`), Xếp lịch Trello (`schedules`), Kỳ thi (`exam-sessions`), Xe tập lái (`vehicles`), Học phí & Hóa đơn (`payments`), Báo cáo (`reports`), CMS (`posts`, `faqs`), Câu hỏi (`questions`).
- `api/` — **Backend API (Next.js Route Handlers):**
  - `[...path]/route.ts` — Cổng API tổng tiếp nhận mọi yêu cầu `/api/*` rồi chuyển vào `src/lib/data/routes.ts`.
  - `admin/*` — API chuyên biệt cho nhập/xuất Excel phân công giáo viên, tạo học viên/giáo viên, cấp lại mật khẩu, công bố lịch, xác nhận kết quả thi.
  - `dat/*` — API nhập DAT đơn lẻ & hàng loạt từ Excel (`bulk-import`, `template`, `_spreadsheet.ts`).
  - `payments/invoice/route.ts` — API xuất hóa đơn / biên nhận học phí PDF bằng `pdfkit`.
  - `reports/export/` & `export/excel/` — API xuất báo cáo Excel.
