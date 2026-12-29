# Quy tắc nghiệp vụ đã chốt

File này ghi quyết định chốt thêm sau [V2](Minh_Huy_File_Chot_Trien_Khai_v2.md). Mục nào ở đây khác V2 hoặc [KE-HOACH.md](KE-HOACH.md) thì theo file này. Phần không nhắc ở đây vẫn theo V2.

## Quyết định ngày 09/12/2026

| Mã | Chủ đề | Quy tắc |
| --- | --- | --- |
| BR01 | Tài khoản học viên | Duyệt hồ sơ xong, Admin tự tạo tài khoản và mật khẩu ban đầu rồi bàn giao cho học viên. Không có luồng gửi lời mời đặt mật khẩu. Học viên tự đổi mật khẩu nếu muốn, không bắt buộc |
| BR02 | Phân công giáo viên | Phân công theo từng học viên, có lưu lịch sử |
| BR03 | Lịch thực hành | Admin tạo lịch; giáo viên xác nhận và ghi nhận buổi học |
| BR04 | Tiến độ lý thuyết | Số bài hoàn thành / số bài được giao. Mở bài không tính là hoàn thành |
| BR05 | Thông báo | Trong hệ thống và email |
| BR06 | Học phí C1 | 18.500.000đ, kèm 1 giờ chạy sa hình. Đóng đủ 1 lần, hoặc 2 đợt 50% (9.250.000đ/đợt) |
| BR07 | Tiến độ thực hành và DAT | Có theo dõi, tách khỏi tiến độ lý thuyết (BR04). Học viên xem của mình, giáo viên xem học viên được giao, Admin xem toàn trung tâm. DAT lấy từ API, file Excel/CSV hoặc nhập tay, luôn ghi rõ nguồn |
| BR08 | Mốc DAT và cách tính tiến độ | Theo bảng dưới. Lưu thành cấu hình theo hạng/loại xe trong database, không viết cứng trong code |
| BR09 | Đăng nhập học viên | Chỉ bằng địa chỉ Gmail và mật khẩu do Admin tạo (BR01). Không đăng nhập bằng SĐT, không dùng nút "Đăng nhập với Google". Học viên chưa có Gmail thì phải có trước khi cấp tài khoản |
| BR10 | Trạng thái hồ sơ | 8 trạng thái tuyển sinh, tách khỏi trạng thái đào tạo: [DATABASE.md](DATABASE.md) mục 11.2 |
| BR11 | Giáo viên phụ trách | Mỗi học viên một giáo viên tại một thời điểm |
| BR12 | Cách cộng DAT | Cộng mọi phiên đã xác minh (`VERIFIED`), **bao gồm cả phiên nhập tay (`MANUAL`) đã xác minh**, không tách đường trường và sân tập. Giáo viên (`TEACHER`) được nhập phiên DAT thủ công cho học viên mình đang phụ trách (đã kích hoạt BR27); phiên do giáo viên nhập lưu thẳng `VERIFIED`, cộng ngay vào tiến độ DAT & điều kiện dự thi BR17, luôn hiển thị rõ nhãn nguồn **"Giáo viên nhập tay"** (`MANUAL`), không tự sửa/xóa bản ghi gốc (nếu nhập nhầm gửi `teacher_requests` cho Admin điều chỉnh qua `dat_adjustment_logs`). *(Đã chốt 18/12/2026)* |
| BR13 | Đề ngẫu nhiên | Không chia số câu theo chương |
| BR14 | Hoàn thành bài học | Học viên tự bấm "Đã học xong". Mở bài không tính (BR04) |
| BR15 | Tiến độ thực hành ngoài DAT | Chỉ hiện số buổi đã ghi nhận, không tính phần trăm |
| BR16 | Giờ sa hình tập thêm | Hạng B: 400.000đ/giờ, hạng C1: 500.000đ/giờ, lưu ở `settings.extra_practice_fee_b` và `settings.extra_practice_fee_c1` (dự phòng `settings.extra_practice_fee`). Học viên đặt, Admin duyệt; duyệt xong tạo lịch thực hành (giáo viên đang phụ trách, BR11) và khoản phí phát sinh. Kế toán ghi nhận thu tiền mặt |
| BR17 | Điều kiện dự thi (bàn giao sang Trường) | 4 điều kiện: lý thuyết đạt khi **cả hai**: hoàn thành >= 70% số bài học (BR04) **và** thi thử lý thuyết đạt (B >= 27/30, C1 >= 32/35, BR20); DAT đủ km, giờ và chạy đêm theo hạng (BR08, BR12); điểm mô phỏng tại trung tâm >= 5.0; đã đóng đủ 100% học phí. Thêm giáo viên xác nhận đủ tay lái. Admin chỉ duyệt khi đủ tất cả |
| BR18 | Nhắc nhở tự động | Lịch thực hành trong 24 giờ tới; học phí đợt 2 trước 10 ngày và 3 ngày. Mỗi nhắc gửi một lần cho mỗi người (`reminder_logs`). Hạn đợt 2 lấy từ `registrations.installment2DueDate` |
| BR19 | Vai trò của trung tâm | Trung tâm tuyển sinh, dạy kèm và liên kết đào tạo với Trường lái xe; **không tổ chức kỳ thi sát hạch chính thức**. Hệ thống quản lý tiến độ để học viên tự tin đi thi, rồi bàn giao danh sách sang Trường. "Kỳ thi" trong hệ thống là lịch thi do Trường thông báo, trung tâm chỉ ghi nhận |
| BR20 | Cấu trúc đề thi thử (quy định cũ, cả hai hạng; **không** áp mốc 1/3/2027) | **B:** 30 câu, 20 phút, đạt >= 27/30: 8 khái niệm và quy tắc; 1 điểm liệt; 1 văn hóa, đạo đức, PCCC, cứu hộ; 1 kỹ thuật lái; 1 cấu tạo, sửa chữa; 9 biển báo; 9 sa hình. **C1:** 35 câu, 22 phút, đạt >= 32/35: 10 khái niệm và quy tắc; 1 điểm liệt; 1 văn hóa, đạo đức, PCCC, cứu hộ; 2 kỹ thuật lái (ưu tiên xe tải dưới 7,5 tấn); 1 cấu tạo, sửa chữa; 10 biển báo; 10 sa hình. Mỗi câu một đáp án đúng, 2 đến 4 lựa chọn. Sai câu điểm liệt là không đạt dù đúng các câu còn lại. Cấu hình lưu ở `exam_configs`, không viết cứng |
| BR21 | Ngân hàng câu hỏi và bộ đề | Một bộ 600 câu dùng chung cho B và C1 (đã nạp trên Neon). B: 20 bộ đề cố định (600 / 30). C1: 18 bộ đề; 600 / 35 không chia đều nên các đề **lặp câu** cho đủ 35. Mỗi đề dựng theo ma trận BR20 từ 6 chương của bộ 600 câu (chương I: câu 1 đến 180; II: 181 đến 205; III: 206 đến 263; IV: 264 đến 300; V: 301 đến 485; VI: 486 đến 600), chọn vòng tròn theo số đề, mỗi đề đúng 1 câu điểm liệt (60 câu điểm liệt dùng lần lượt). Đề ngẫu nhiên (BR13) chưa đổi theo ma trận. Tiến độ luyện thi = làm đủ các bộ đề của hạng |
| BR22 | Kết quả thi | Chỉ hai nhãn: **Đậu** và **Thi lại** (còn gọi "Chưa đạt"). Bỏ nhãn "Rớt". "Thi lại" không hủy hồ sơ, không học lại từ đầu: học viên đăng ký thi bổ sung với Trường (phần đã đạt được bảo lưu theo quy định, **CHỜ XÁC MINH** thời hạn bảo lưu). Học viên chưa đạt được **báo trên web ở mục thông báo**; tư vấn viên hỗ trợ đăng ký lịch thi bổ sung và thu hộ phí thi lại (nếu có) |
| BR23 | Gói C1 | Chỉ một gói C1, **số sàn**. Pháp luật không có C1 số tự động: không có gói, không có mốc DAT, không có dòng học phí riêng |
| BR24 | Quyền xem CCCD | Chỉ ADMIN xem CCCD đầy đủ (mỗi lần xem ghi `audit_logs`). CONSULTANT, ACCOUNTANT chỉ thấy tên, SĐT và CCCD che dạng `079200******`. Khi nhập hồ sơ mới, hệ thống kiểm tra trùng CCCD ngầm (bằng `nationalIdHash`) và chỉ báo "trùng", không lộ số. Hệ thống chỉ có năm vai trò, không thêm vai trò Giáo vụ: phần việc hồ sơ pháp lý nộp sang Trường do ADMIN làm |

## Quyết định ngày 10/12/2026

| Mã | Chủ đề | Quy tắc |
| --- | --- | --- |
| BR25 | Quên mật khẩu | Không làm. Học viên quên mật khẩu thì Admin đặt lại (BR01) |
| BR26 | Sửa học phí, đợt đóng | Admin được sửa. Hồ sơ đã đăng ký giữ nguyên giá đã chốt (`registrations.feeSchedule`). Luôn 2 đợt, tổng bằng học phí. Đã làm (Chặng 3) |

### BR08: mốc DAT tối thiểu (đã chốt 09/12/2026: km khớp Thông tư 17/2026/TT-BXD; giờ giữ 12/20/24)

| Hạng / loại xe | Km | Giờ lái đường trường | Ban đêm |
| --- | --- | --- | --- |
| B số tự động | 710 | 12 | Bắt buộc có |
| B số sàn (cơ khí) | 810 | 20 | Bắt buộc có; có thể gồm giờ trên xe số tự động theo quy định từng giai đoạn |
| C1 | 825 | 24 | Bắt buộc có |

Tiến độ DAT theo dõi đủ 3 chỉ số:

1. Số km đã chạy / mốc tối thiểu.
2. Số giờ đường trường / mốc tối thiểu.
3. Đã có giờ chạy ban đêm hay chưa.

Chỉ tính dữ liệu đã xác minh (`VERIFIED`), bao gồm cả dữ liệu đồng bộ/file và phiên nhập tay đã xác minh (BR12). Dữ liệu nhập tay phải luôn hiển thị rõ nguồn (ví dụ: "Giáo viên nhập tay").

Ghi chú đối chiếu:

- BR08: người dùng xác nhận ngày 09/12/2026 các mốc km (B số sàn 810, B số tự động 710, C1 825) khớp Thông tư 17/2026/TT-BXD; đã bỏ nhãn CHỜ XÁC MINH cho km. C1 chỉ còn số sàn (BR23), bảng trên không có dòng C1 số tự động.
- Giờ DAT: người dùng chốt 09/12/2026 giữ **B tự động 12 giờ, B số sàn 20 giờ, C1 24 giờ** (bản 24/40/48 từng gửi không dùng). Bảng trên và seed đã khớp.

- BR02: V2 còn nhắc phân công theo lớp; không làm phân công theo lớp.
- BR03: V2 (TE05) đã sửa ngày 09/12/2026: giáo viên không tạo lịch.
- BR01: mật khẩu chỉ lưu dạng hash; Admin không xem lại được, quên thì đặt lại.
- BR06: bảng giá trong V2 đã sửa theo mức này ngày 09/12/2026.
- BR07: theo V2 (ST10, ST11, TE07, AD10 và mục DAT).

## Đã chốt 09/12/2026 (mục từng là CHỜ XÁC NHẬN)

- **Cảnh báo chậm tiến độ (dashboard giáo viên):** học viên 14 ngày liền không có hoạt động học hoặc thực hành thì bị cảnh báo.
- **Nhà cung cấp DAT:** chưa có. Vận hành bằng import CSV/Excel và nhập tay có kiểm soát (không giả định có API hay GPS).
- **Mốc DAT chuẩn:** B số tự động 710 km, B số sàn 810 km, C1 825 km (số sàn), đều yêu cầu có chạy ban đêm. Km đã xác nhận khớp văn bản gốc ngày 09/12/2026, web không còn ghi CHỜ XÁC MINH cho km. Giờ: 12/20/24 (BR08).

- **Dữ liệu DAT nhập tay (đã chốt 18/12/2026):** Giáo viên (`TEACHER`) được nhập phiên DAT thủ công cho học viên đang phụ trách đã kích hoạt (BR27), lưu thẳng `VERIFIED` và **tính trực tiếp** vào tiến độ DAT và điều kiện dự thi BR17 (BR12). Luôn giữ rõ nhãn nguồn `MANUAL` ("Giáo viên nhập tay") và không cho tự sửa/xóa bản ghi gốc.

## Chưa chốt

- Hạng B số sàn: phần giờ được chạy trên xe số tự động là bao nhiêu, theo giai đoạn nào (CHỜ XÁC MINH).
- Giáo viên có được đề xuất đổi lịch thực hành không.
- Các mục còn lại ở "Điểm chưa chắc cần xác nhận" trong V2: quy trình ghi nhận và điều chỉnh buổi thực hành, nội dung pháp lý.

## Quyết định ngày 16/12/2026

| Mã | Chủ đề | Quy tắc |
| --- | --- | --- |
| BR27 | Khóa tính năng tới khi đóng Đợt 1 (Cách A) | Form đăng ký và Zalo chỉ tiếp nhận hồ sơ, không thu tiền. Admin duyệt xong cấp tài khoản, xếp lớp, đợt đóng như BR01, BR26. Học viên **chờ kích hoạt** cho đến khi tổng tiền đã thu (PayOS thành công + phiếu thu tại quầy) **>= Đợt 1**. Trạng thái không lưu cột riêng mà tính từ các giao dịch `PAID`, nên PayOS và Kế toán đều kích hoạt đúng một cách. Chưa kích hoạt: đăng nhập, xem học phí, tạo link PayOS, thông báo, đổi mật khẩu được; mọi API còn lại của học viên trả 403 mã `ACCOUNT_PENDING_ACTIVATION`; web đưa về `/student/payments`. Giáo viên không thấy học viên chưa kích hoạt trong `/teacher/students`; Admin không xếp lịch thực hành cho họ |
| BR28 | Thu tiền tại quầy | Kế toán/Admin nhập **đúng số tiền thực nhận** (đóng lẻ được), phương thức tiền mặt hoặc chuyển khoản, mã phiếu thu, ngày thu, ghi chú. Số tiền không vượt công nợ. Tiền cộng dồn trừ lần lượt từng đợt. Đợt đã đủ thì không tạo link PayOS cho đợt đó; webhook PayOS đến muộn vẫn ghi nhận một lần (idempotent) và báo "thu thừa" để đối soát. Hủy phiếu thu tại quầy bắt buộc lý do, giữ dòng (trạng thái `CANCELLED`), học viên có thể bị khóa lại. Mọi thao tác ghi `audit_logs` (người làm, số tiền, phương thức, lý do). Chuyển khoản lưu như kênh `CASH`, phương thức nằm trong `audit_logs` (`schema.prisma` không đổi). Migration `20261216090000_cho_thu_le_nhieu_lan` bỏ chỉ mục duy nhất `payments_one_paid_cash` (một phiếu thu quầy mỗi đợt) để thu lẻ nhiều lần; chống ghi trùng dựa vào giao dịch Serializable và kiểm tra công nợ |
