# Hướng dẫn sử dụng theo vai trò

Áp dụng cho nhánh `feat/production-deploy` (gồm giai đoạn 3, 6 đến 10B). Phần tuyển sinh (form đăng ký, tra cứu hồ sơ, quản trị hồ sơ) nằm trên `feat/admissions`, chưa gộp nên chưa có trong hướng dẫn này.

## Chung cho mọi vai trò

- Đăng nhập tại `/login` bằng email và mật khẩu do Admin cấp. Sai 5 lần trong 1 phút thì phải chờ.
- Lần đầu đăng nhập nên đổi mật khẩu tại **Đổi mật khẩu** (`/account/password`). Đổi xong, các phiên khác bị đăng xuất.
- Chuông góc trên menu là thông báo; bấm vào để xem và đánh dấu đã đọc.
- Phiên đăng nhập hết sau 8 giờ. Tài khoản bị khóa thì mất quyền ngay.

## ADMIN (quản trị)

Vào `/admin`. Menu:

| Mục | Việc làm |
| --- | --- |
| Tài khoản | Tạo tài khoản 5 vai trò, khóa/mở, đặt lại mật khẩu |
| Lịch lý thuyết | Xếp buổi cho lớp (giáo viên, phòng hoặc link online), sửa, hủy; chặn trùng giờ |
| Lịch thực hành | Xếp lịch cho học viên, giáo viên, xe; hệ thống chặn trùng giờ giáo viên và xe |
| Xe tập lái | Thêm, sửa, ngừng dùng xe |
| Học phí | Xem công nợ, thu tiền mặt, tạo link PayOS, đối soát, in biên nhận |
| Báo cáo | Số liệu theo tháng: tuyển sinh, doanh thu, học tập |
| Bài viết, Câu hỏi thường gặp | Nội dung trang công khai |
| Thiết lập | Thông tin trung tâm (tên, địa chỉ, hotline...) và mốc DAT |
| Nhật ký thao tác | Ai làm gì, lúc nào (chỉ đọc) |
| DAT (5 mục) | Nguồn, thiết bị, nhập file DAT, phiên DAT, báo cáo. Dữ liệu gốc giữ nguyên, ghi rõ nguồn |
| Thông báo | Gửi thông báo trong hệ thống (kèm email nếu có SMTP) |

Phân công giáo viên cho học viên và ngân hàng câu hỏi, đề thi thử mới có API, chưa có màn hình.

## CONSULTANT (tư vấn viên)

Vào `/admin`: xem dashboard tuyển sinh và thông báo. Quản lý hồ sơ đăng ký có sau khi gộp `feat/admissions`. Không xem được học phí, DAT, tài khoản. Chỉ thấy tên, SĐT và CCCD che dạng `079200******`; chỉ Admin xem CCCD đầy đủ (quy tắc BR24, code chưa sửa theo).

## ACCOUNTANT (kế toán)

Vào `/admin`: dashboard và **Học phí**: công nợ theo hồ sơ, ghi nhận thu tiền mặt, tạo link PayOS, đối soát giao dịch, biên nhận. Trạng thái "đã thanh toán" chỉ đổi khi PayOS gọi webhook hợp lệ hoặc kế toán ghi thu tiền mặt.

## TEACHER (giáo viên)

Vào `/teacher`. Chỉ thấy học viên đang được phân công.

| Mục | Việc làm |
| --- | --- |
| Lịch dạy | Xem và xác nhận lịch thực hành; xem buổi lý thuyết mình dạy |
| Ghi nhận buổi học | Điểm danh, ghi giờ bắt đầu/kết thúc, nhận xét |
| Tiến độ DAT | Km, giờ, giờ ban đêm so với mốc của hạng |
| Báo cáo | Lý thuyết, thi thử, buổi thực hành, DAT của học viên phụ trách |

## STUDENT (học viên)

Vào `/student`. Chỉ thấy dữ liệu của mình.

| Mục | Việc làm |
| --- | --- |
| Lịch học | Buổi lý thuyết của lớp và lịch tập lái sắp tới |
| Buổi đã tập | Lịch sử buổi học, nhận xét của giáo viên |
| Tiến độ DAT | Km, giờ so với mốc |
| Học phí | Đợt cần đóng, thanh toán qua PayOS, tải biên nhận |

Thi thử: khách dùng `/thi-thu` trên trang công khai. Bài thi thử của học viên đã có API, chưa có màn hình trong cổng học viên.
