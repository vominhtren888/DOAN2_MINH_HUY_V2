# Kế hoạch triển khai

Nguồn nghiệp vụ: [Minh_Huy_File_Chot_Trien_Khai_v2.md](Minh_Huy_File_Chot_Trien_Khai_v2.md) (V2). File này ghi quyết định chốt thêm, thứ tự làm và tiến độ.

## Đã chốt thêm ngày 08/12/2026

- Học phí C1: **18.500.000đ**, gồm lệ phí thi, khám sức khỏe và 1 giờ tập sa hình; 2 đợt, mỗi đợt 9.250.000đ.
- Hạng B dạy cả số sàn và số tự động, cùng giá. Hạng C1 chỉ số sàn, một gói duy nhất (chốt 09/12/2026, BR23).
- Chốt 09/12/2026 ([BUSINESS_RULES.md](BUSINESS_RULES.md) BR17, BR19 đến BR24): trung tâm không tổ chức thi chính thức, liên kết với Trường; đề thi thử theo quy định cũ (B 30 câu/20 phút/đạt 27, C1 35 câu/22 phút/đạt 32); một bộ 600 câu dùng chung, B 20 bộ đề, C1 18 bộ đề lặp câu; kết quả Đậu/Thi lại; chỉ ADMIN xem CCCD đầy đủ.
- Database PostgreSQL trên **Neon**; package manager npm.
- Làm từng giai đoạn, dừng lại để duyệt sau mỗi giai đoạn.

## Đã chốt thêm ngày 13/12/2026

- Khách thi thử được, không lưu lịch sử; học viên có lộ trình bộ đề, câu hay sai, lịch sử, ôn theo chương.
- Zalo dùng số hotline. Web bỏ chữ "Ảnh minh họa".
- Giao diện theo cấu trúc web mẫu, màu xanh da trời; bản demo hiển thị giáo viên, đánh giá, số liệu mẫu không gắn nhãn (ngoại lệ của quy tắc "không bịa", chỉ cho bản demo; production ẩn).

## 12 tuần (theo V2)

| Tuần | Giai đoạn | Việc chính | Tiến độ |
| --- | --- | --- | --- |
| 1 | Chốt yêu cầu | SRS, quyền, quy trình, sitemap | V2 đã có; chưa có SRS riêng, còn câu hỏi mở |
| 2 | Thiết kế | UI/UX, ERD, database, monorepo | Khung, database tuyển sinh, giao diện công khai xong; database đào tạo, DAT xong |
| 3 | Nền tảng | Auth, 5 vai trò, users, hồ sơ, audit log | Đã làm, chờ duyệt; màn xem nhật ký xong (10B, `b31e154`) |
| 4 | Website công khai | Trang chủ, khóa học, học phí, lịch, tin tức, FAQ, liên hệ | Đã làm (trước tuần 3), chờ duyệt; quản trị bài viết, FAQ, thiết lập xong (10A, `b31e154`) |
| 5 | Tuyển sinh | Đăng ký, hồ sơ, ghi danh, cấp tài khoản học viên | Chưa |
| 6 | Cổng học viên | Dashboard, khóa học, học liệu, tiến độ, luyện tập | Chưa |
| 7 | Thi thử, cổng giáo viên | Câu hỏi, thi thử, phân công, hồ sơ học viên | Chưa |
| 8 | Thực hành | Lịch, buổi học, điểm danh, nhận xét, xe | API và giao diện xong (7A, 7B), chưa kiểm tra trên trình duyệt |
| 9 | DAT | Adapter, import Excel/CSV, đối chiếu, báo cáo | API và giao diện xong (phần 8A, 8B, commit `b31e154`); chưa có nhà cung cấp thật |
| 10 | Tài chính | Học phí, PayOS, webhook, đối soát | API và giao diện xong (phần 9A, 9B, commit `b31e154`); chưa thử với PayOS thật |
| 11 | Kiểm thử | Quyền, truy cập chéo ID, DAT, thanh toán, bảo mật | Chưa |
| 12 | Hoàn thiện | Deploy, backup, hướng dẫn, báo cáo, slide | Thông báo, báo cáo, dashboard theo vai trò xong (10A, 10B, `b31e154`); bảng đối chiếu mã chức năng trong PROGRESS. Chuẩn bị deploy (Dockerfile API, `.env.example`, [DEPLOY_CHECKLIST.md](DEPLOY_CHECKLIST.md), [USER_GUIDE.md](USER_GUIDE.md)) trên `feat/production-deploy`; chưa deploy |

Mỗi giai đoạn có tiêu chí nghiệm thu, báo cáo file thay đổi, kết quả build/test và lỗi tồn đọng. Database của giai đoạn nào thì thiết kế và duyệt trước giai đoạn đó.

## Giả định tạm (chưa được duyệt)

- Đủ 18 tuổi: tính đến ngày khai giảng (không chọn đợt thì ngày đăng ký) + 2,5 tháng. Đã dùng trong `apps/api/src/admissions/rules.ts`.
- Số chỗ còn: trừ khi đợt 1 được thanh toán hoặc đã xếp lớp; hủy thì hoàn chỗ. Chưa làm: form đăng ký chưa kiểm tra sĩ số.
- Mục chưa có (email, ảnh, logo, sân tập, đánh giá, số liệu): ẩn khối, không bịa.

## Câu hỏi đang mở

Xem mục 11 của [PROJECT_UNDERSTANDING_REVIEW.md](PROJECT_UNDERSTANDING_REVIEW.md).

## Cần có từ Minh

| Thứ | Cần ở tuần |
| --- | --- |
| Email, Zalo, Facebook, logo, ảnh | 4 |
| Tài khoản gửi email (SMTP), khóa Turnstile (code đã sẵn từ giai đoạn 4) | 5 |
| Học liệu lý thuyết | 6 |
| Bộ câu hỏi thi thử | 7 |
| Thông tin nhà cung cấp DAT | 9 |
| Khóa PayOS (tự điền vào `apps/api/.env`, không gửi qua chat) | 10 |
| Tên miền | 12 |
