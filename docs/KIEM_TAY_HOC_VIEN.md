# Kiểm tay vai trò Học viên

Tạo tài khoản: xem đầu file `scripts/tao-10-hoc-vien-kiem-tay.mjs`. Đăng nhập ở `http://localhost:3000/login`, chọn cổng Học viên. Email là `<gmail>+hvNN@gmail.com`.

| TK | Kịch bản | Làm gì | Kết quả mong đợi | Đạt? |
| --- | --- | --- | --- | --- |
| hv01 | Chưa đóng gì | Đăng nhập; gõ `/student/theory`; tại Học phí bấm trả Đợt 1 qua PayOS (2.000đ, tiền thật) | Bị đưa về Học phí, có banner. Trả xong: trạng thái tự đổi, vào học được, cộng đúng 1 lần | [ ] |
| hv02 | Đã đóng 1.000đ | Xem công nợ; gõ `/student/theory` | Đợt 1 còn thiếu 1.000đ; vẫn bị chặn | [ ] |
| hv03 | Đủ Đợt 1, chưa xếp lớp | Vào lý thuyết, ôn tập, thi thử; xem lịch học | Học được; lịch trống, không lỗi; còn nợ Đợt 2 | [ ] |
| hv04 | Đang học B, có giáo viên | Làm một bộ đề, nộp, F5; xem lịch, hồ sơ, DAT | Có kết quả và lịch sử; vẫn đăng nhập sau F5 | [ ] |
| hv05 | Đã đóng hết (B số sàn) | Xem Học phí | Công nợ 0, không còn nút trả | [ ] |
| hv06 | C1 đang học | Làm thi thử | Đề C1 35 câu, không thấy đề B | [ ] |
| hv07 | C1 chờ kích hoạt | Tạo link PayOS rồi bấm Hủy (không trả) | Giao dịch không thành `PAID`; vẫn bị chặn | [ ] |
| hv08 | Phiếu thu đã hủy | Xem Học phí; gõ `/student/theory` | Phiếu hủy không tính vào số đã đóng; bị chặn | [ ] |
| hv09 | Chưa có hồ sơ | Đăng nhập, mở từng mục | Không trắng trang, không lỗi 500; không học được | [ ] |
| hv10 | Bị khóa | Đăng nhập | Không vào được, có thông báo | [ ] |

Chung, làm trên hv04:

- [ ] Gõ `/admin` và `/teacher/dashboard`: không vào được.
- [ ] Đăng nhập sai mật khẩu, và chọn sai cổng: báo lỗi.
- [ ] Đổi mật khẩu rồi đăng nhập lại (chạy lại script sẽ đặt lại mật khẩu chung).
- [ ] Đăng xuất rồi bấm Back: không thấy dữ liệu riêng.
