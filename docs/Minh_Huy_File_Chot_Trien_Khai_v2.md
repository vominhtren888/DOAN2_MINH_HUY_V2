# File chốt triển khai – Hệ thống Website và Quản lý đào tạo lái xe Minh Huy (Đồ án 2)

> **Cập nhật 09/12/2026:** quyết định chốt thêm nằm ở [BUSINESS_RULES.md](BUSINESS_RULES.md); khác nhau thì theo file đó.

Phiên bản cập nhật: 08/12/2026 · @Minh Trên

> Phiên bản này cập nhật phạm vi từ website giới thiệu/đăng ký thành hệ thống quản lý đào tạo có cổng học viên, cổng giáo viên, quản trị trung tâm và theo dõi DAT. Các nội dung pháp lý và thông tin trung tâm được giữ theo tài liệu gốc; các điểm chưa xác minh tiếp tục được đánh dấu.

## Tóm tắt và phạm vi đồ án

Dự án xây dựng **hệ thống quản lý và đào tạo lái xe ô tô trực tuyến cho Trung tâm đào tạo lái xe Minh Huy**. Đây không chỉ là website giới thiệu và thu nhận đăng ký, mà còn có cổng học viên, cổng giáo viên và khu vực quản trị trung tâm.

Website `https://laixeanninh.vn/` chỉ là **nguồn tham khảo về bố cục, cách trình bày khóa học, học phí, nội dung giới thiệu và cách thu hút khách đăng ký**. Không sao chép thương hiệu, logo, hình ảnh, nội dung, dữ liệu đánh giá hoặc số liệu của website đó. Phạm vi và nghiệp vụ của Minh Huy được xác định riêng trong tài liệu này.

Hạng bằng triển khai: **B và C1**. Không triển khai hạng xe máy A1, A.

Vai trò của trung tâm (chốt 09/12/2026, BR19): Minh Huy tuyển sinh, dạy kèm và liên kết đào tạo với Trường lái xe; **không tổ chức kỳ thi sát hạch chính thức**. Hệ thống quản lý tiến độ để học viên tự tin đi thi và bàn giao danh sách sang Trường. Hạng C1 chỉ có số sàn, không có C1 số tự động (BR23).

### Mục tiêu hệ thống

1. Giới thiệu trung tâm, khóa học B/C1, học phí, lịch khai giảng và tiếp nhận đăng ký.
2. Quản lý tuyển sinh, hồ sơ, khóa học, lớp/đợt khai giảng và học phí.
3. Cấp tài khoản cho học viên để học lý thuyết, luyện tập, thi thử và theo dõi tiến độ học.
4. Cấp tài khoản cho giáo viên để quản lý toàn bộ học viên được phân công, theo dõi lý thuyết, lịch thực hành, kết quả và dữ liệu DAT liên quan.
5. Quản lý đào tạo thực hành, buổi học, lịch học, giáo viên, xe và tiến độ thực hành.
6. Theo dõi và tổng hợp dữ liệu DAT thông qua nguồn tích hợp hoặc nhập dữ liệu được nhà cung cấp hỗ trợ.
7. Cung cấp cho Admin khả năng quản lý và giám sát toàn bộ hoạt động của trung tâm.
8. Quản lý thanh toán học phí online qua PayOS/VietQR và đối soát giao dịch.

### Trong phạm vi

- Website công khai, responsive cho desktop, tablet và điện thoại.
- Đăng ký tư vấn, đăng ký khóa học, quản lý hồ sơ và cấp tài khoản học viên.
- Năm vai trò: `ADMIN`, `CONSULTANT`, `ACCOUNTANT`, `TEACHER`, `STUDENT`.
- Cổng học viên: học lý thuyết, luyện tập, thi thử, xem lịch, theo dõi tiến độ lý thuyết/thực hành/DAT, xem học phí của chính mình.
- Cổng giáo viên: quản lý học viên được phân công, hồ sơ đào tạo, tiến độ lý thuyết, lịch và buổi thực hành, nhận xét, dữ liệu DAT và báo cáo học viên phụ trách.
- Khu vực quản trị: quản lý tài khoản, phân quyền, tuyển sinh, học viên, giáo viên, phân công giáo viên, khóa/lớp học, nội dung học, câu hỏi, lịch thực hành, xe, DAT, học phí, giao dịch, bài viết và FAQ.
- Quản lý dữ liệu thực hành và DAT: hỗ trợ thiết kế tích hợp API nhà cung cấp, nhập Excel/CSV và nhập thủ công có kiểm soát. Nguồn DAT thực tế hiện **chưa xác định**.
- Thi thử lý thuyết, chấm điểm tự động và lưu lịch sử.
- Thanh toán học phí online qua PayOS/VietQR; xác nhận giao dịch bằng webhook.
- Báo cáo tiến độ đào tạo theo học viên, giáo viên, khóa/lớp và toàn trung tâm.

### Ngoài phạm vi hoặc chưa cam kết

- Hoàn tiền tự động.
- Kết nối trực tiếp hệ thống sát hạch/cấp GPLX của Bộ Công an.
- Tự động kết nối DAT thời gian thực khi chưa có nhà cung cấp, tài liệu API, quyền truy cập và điều kiện kỹ thuật.
- Quản lý cabin mô phỏng như một hệ thống độc lập. Nếu trung tâm cần quản lý cabin, sẽ phân tích bổ sung sau.
- Ứng dụng iOS/Android riêng; trước mắt dùng website responsive.
- Tự động xác nhận dữ liệu đào tạo chính thức khi dữ liệu chưa được đồng bộ/xác minh từ nguồn có thẩm quyền hoặc nhà cung cấp.

### Nguyên tắc quan trọng

- Dữ liệu học viên, tiến độ đào tạo, thực hành và DAT phải liên kết với đúng hồ sơ học viên và khóa học.
- Học viên chỉ xem dữ liệu của chính mình.
- Giáo viên chỉ xem và thao tác trên học viên được phân công.
- Admin có quyền quản lý toàn bộ trung tâm.
- Consultant và Accountant chỉ được truy cập đúng nhóm nghiệp vụ được phân quyền.
- Dữ liệu nhập tay đã xác minh (`VERIFIED`) được tính vào tiến độ DAT và điều kiện dự thi BR17 theo quyết định chốt ngày 18/12/2026 (BR12); riêng phiên do giáo viên nhập cho học viên đang phụ trách (đã kích hoạt BR27) lưu thẳng `VERIFIED`. Giao diện và báo cáo **luôn** phải thể hiện rõ nguồn dữ liệu (phân biệt dữ liệu thiết bị/file với "Giáo viên nhập tay" / `MANUAL`), không cho giáo viên tự sửa/xóa bản ghi gốc.
- Chức năng chỉ được xem là đã tích hợp DAT thật sau khi kiểm tra kết nối với nguồn dữ liệu thực tế.

## Mô hình vai trò và phân quyền

Hệ thống sử dụng thống nhất năm role sau. Không sử dụng role `STAFF`; nhân viên tư vấn được định danh là `CONSULTANT` để khớp với mô hình cơ sở dữ liệu đã thống nhất.

| Role | Tên hiển thị | Phạm vi quyền |
|---|---|---|
| `ADMIN` | Quản trị viên | Toàn quyền trên toàn hệ thống và dữ liệu trung tâm |
| `CONSULTANT` | Tư vấn viên | Tiếp nhận khách hàng, tư vấn, quản lý đăng ký và hồ sơ tuyển sinh theo quyền |
| `ACCOUNTANT` | Kế toán | Học phí, đợt thu, giao dịch, biên nhận và đối soát |
| `TEACHER` | Giáo viên | Quản lý các học viên được Admin phân công; theo dõi và cập nhật nghiệp vụ đào tạo được cấp quyền |
| `STUDENT` | Học viên | Học, thi thử và xem hồ sơ/tiến độ/thông tin của chính mình |

### 1. ADMIN — Quản trị viên

- Quản lý toàn bộ tài khoản và vai trò.
- Tạo, khóa, mở khóa tài khoản học viên, giáo viên và nhân viên.
- Quản lý hồ sơ, tuyển sinh, khóa học, lớp/đợt khai giảng.
- Phân công giáo viên phụ trách học viên/lớp học; thay đổi phân công và xem lịch sử phân công.
- Quản lý nội dung lý thuyết, ngân hàng câu hỏi, cấu hình đề thi và kết quả.
- Quản lý lịch thực hành, buổi thực hành, giáo viên, xe và dữ liệu tiến độ.
- Quản lý nguồn dữ liệu DAT, thiết bị, xe, nhập dữ liệu, đồng bộ và báo cáo.
- Quản lý học phí, giao dịch, PayOS và đối soát.
- Quản lý tin tức, FAQ, cấu hình website và báo cáo toàn trung tâm.
- Xem nhật ký thao tác và lịch sử thay đổi dữ liệu.

### 2. CONSULTANT — Tư vấn viên

- Tiếp nhận đăng ký tư vấn và đăng ký khóa học.
- Liên hệ khách hàng, cập nhật ghi chú tư vấn.
- Quản lý hồ sơ tuyển sinh và trạng thái xử lý trong phạm vi được cấp.
- Không xem được CCCD đầy đủ: chỉ thấy tên, SĐT và CCCD che dạng `079200******`; hệ thống báo trùng CCCD ngầm khi nhập hồ sơ (BR24). Chỉ ADMIN xem CCCD đầy đủ.
- Hướng dẫn học viên chuẩn bị hồ sơ.
- Theo dõi tình trạng hồ sơ trước khi xếp lớp.
- Không tự cấp quyền Admin, không sửa dữ liệu DAT gốc, không tự xác nhận giao dịch thanh toán nếu không có quyền kế toán.

### 3. ACCOUNTANT — Kế toán

- Xem hồ sơ cần thiết phục vụ thu học phí.
- Quản lý học phí, các đợt đóng, công nợ và biên nhận.
- Theo dõi giao dịch PayOS, tiền mặt và trạng thái thanh toán.
- Đối soát giao dịch, xuất báo cáo tài chính trong phạm vi hệ thống.
- Không chỉnh sửa kết quả học tập, dữ liệu thực hành hoặc dữ liệu DAT gốc.

### 4. TEACHER — Giáo viên

- Xem danh sách học viên được Admin phân công.
- Xem hồ sơ đào tạo và thông tin cần thiết của học viên phụ trách.
- Theo dõi tiến độ học lý thuyết, kết quả luyện tập và thi thử.
- Quản lý lịch thực hành trong phạm vi được cấp quyền.
- Ghi nhận buổi thực hành, điểm danh, thời lượng, nội dung hướng dẫn và nhận xét kỹ năng.
- Theo dõi dữ liệu DAT của học viên phụ trách; phân biệt dữ liệu đã đồng bộ/xác minh với dữ liệu nhập thủ công.
- Gửi thông báo cho học viên phụ trách.
- Xem báo cáo tiến độ học viên mình phụ trách.
- Không xem học viên do giáo viên khác phụ trách nếu chưa được Admin phân quyền.
- Không sửa học phí, giao dịch, tài khoản người dùng hoặc dữ liệu DAT gốc đã nhập/đồng bộ. Nếu cần điều chỉnh phải tạo yêu cầu hoặc ghi chú để Admin xử lý theo quy trình.

### 5. STUDENT — Học viên

- Đăng nhập và quản lý thông tin tài khoản cá nhân.
- Xem khóa học, lớp/đợt khai giảng và giáo viên phụ trách.
- Học lý thuyết online theo nội dung trung tâm cung cấp.
- Xem tài liệu/bài học; đánh dấu tiến độ học theo quy tắc hệ thống.
- Luyện tập câu hỏi theo chương/chủ đề.
- Thi thử, xem điểm, đáp án và lịch sử thi thử.
- Theo dõi tiến độ lý thuyết và kết quả học tập.
- Xem lịch học lý thuyết và thực hành.
- Xem các buổi thực hành đã ghi nhận, nhận xét của giáo viên và tiến độ thực hành.
- Xem dữ liệu DAT của chính mình khi đã có nguồn dữ liệu phù hợp.
- Xem học phí, các đợt đã đóng, số tiền còn phải đóng và biên nhận của chính mình.
- Nhận thông báo từ trung tâm và giáo viên.
- Không xem hồ sơ, kết quả, lịch học, dữ liệu DAT hoặc học phí của học viên khác.

### Ma trận quyền tổng quát

| Nhóm chức năng | ADMIN | CONSULTANT | ACCOUNTANT | TEACHER | STUDENT |
|---|---|---|---|---|---|
| Website công khai | Có | Có | Có | Có | Có |
| Quản lý tài khoản/role | Toàn quyền | Không | Không | Không | Chỉ tài khoản mình |
| Tuyển sinh/hồ sơ đăng ký | Toàn quyền | Theo quyền | Xem phần cần thu phí | Xem học viên được giao | Xem hồ sơ mình |
| Phân công giáo viên | Toàn quyền | Không | Không | Xem phân công mình | Xem giáo viên mình |
| Học liệu lý thuyết | Quản lý | Không | Không | Theo dõi học viên | Học |
| Câu hỏi/đề thi | Quản lý/cấu hình | Không | Không | Theo dõi kết quả | Luyện tập/thi thử |
| Lịch/buổi thực hành | Toàn quyền | Không | Không | Học viên được giao | Xem lịch và kết quả mình |
| Xe và thiết bị DAT | Toàn quyền | Không | Không | Xem dữ liệu học viên được giao | Xem dữ liệu mình |
| Nhập/đồng bộ DAT | Quản lý | Không | Không | Không sửa dữ liệu gốc | Không |
| Học phí/giao dịch | Toàn quyền | Xem trạng thái cần tư vấn | Quản lý | Không | Chỉ xem của mình |
| Tin tức/FAQ | Toàn quyền | Theo quyền nếu được cấp | Không | Không | Đọc |
| Báo cáo | Toàn trung tâm | Tuyển sinh | Tài chính | Học viên được giao | Cá nhân |

Việc kiểm tra quyền phải thực hiện ở Backend API, không chỉ ẩn menu ở Frontend. Các quyền chi tiết có thể được tinh chỉnh bằng permission, nhưng không được làm thay đổi năm role chuẩn ở trên nếu chưa duyệt.

## Thông tin Trung tâm Minh Huy

Web dùng thông tin thật của trung tâm do Minh cung cấp ngày 08/12/2026; các ô "Chờ bổ sung" cần có trước tuần 3.

| Thông tin | Giá trị |
| --- | --- |
| Tên hiển thị | Trung tâm đào tạo lái xe ô tô Minh Huy |
| Địa chỉ | 20B/8 Khóm 21, Phường Bạc Liêu, Tỉnh Cà Mau |
| Hotline | 0813 005 590 |
| Giờ làm việc | Linh hoạt (ghi trên web: "Linh hoạt, gọi trước khi đến") |
| Học phí hạng B | 16.500.000đ trọn gói, đã gồm lệ phí thi, khám sức khỏe và 1 giờ tập sa hình |
| Học phí hạng C1 | 18.500.000đ, đã gồm lệ phí thi, khám sức khỏe và 1 giờ tập sa hình (chốt, BR06) |
| Các đợt đóng | Đợt 1: 50% ngay khi đăng ký (B 8.250.000đ, C1 9.250.000đ). Đợt 2: 50% còn lại trước khi thi (B 8.250.000đ, C1 9.250.000đ). Đóng đủ ở đợt 1 thì không có đợt 2. Cả hai đợt thanh toán online được |
| Phí phát sinh | Giá thuê sân tập sa hình thêm (ngoài giờ đã gồm trong gói): hạng B 400.000đ/giờ, hạng C1 500.000đ/giờ, học viên tự thuê, không bắt buộc |
| Lịch khai giảng | Ngày 1–15 hằng tháng |
| Thời gian học | 2,5–3 tháng |
| Giáo viên | Lê Trần Gia Huy |
| Tài khoản PayOS | Trung tâm đã có; khóa API Minh đưa vào biến môi trường khi triển khai, không ghi vào tài liệu |
| Giấy phép đào tạo lái xe (số, ngày cấp) | Chờ bổ sung, không bắt buộc |
| Zalo | Dùng số hotline 0813 005 590 (người dùng yêu cầu 13/12/2026) |
| Email, Facebook, tên miền | Chờ bổ sung |
| Địa điểm sân tập, số xe, cabin | Chờ bổ sung |
| Ảnh giáo viên, logo, ảnh cơ sở | Chờ bổ sung (web đang dùng logo vẽ tạm) |

Số liệu uy tín và tỉ lệ đậu chỉ đăng khi trung tâm có số liệu thật; không ghi số ước lượng.

## Phân tích web mẫu laixeanninh.vn

Web mẫu là một trang landing dài (one-page) kèm vài trang con cho từng hạng bằng; mọi trang đều dồn về một form tư vấn và nút gọi/Zalo. Số liệu dưới đây đọc trực tiếp từ [trang chủ](https://laixeanninh.vn/), [trang hạng B](https://laixeanninh.vn/bang-lai-xe-o-to-hang-b/) và [Hỏi đáp](https://laixeanninh.vn/hoi-dap/) ngày 08/12/2026.

**Lưu ý về phạm vi:** laixeanninh.vn chỉ được dùng để tham khảo cách trình bày website công khai. Minh Huy có thêm hệ thống đào tạo và quản lý nội bộ gồm cổng học viên, cổng giáo viên, Admin, dữ liệu thực hành và DAT; không lấy cấu trúc chức năng của website mẫu làm giới hạn cho các module này.

### Sitemap (menu chính)

| Mục menu | Đường dẫn | Ghi chú |
| --- | --- | --- |
| Trang chủ | / | Landing dài, 16 khối |
| Khóa học | /#khoa-hoc | Menu con: Ô tô B, Tải C1/C, Xe máy A1, Mô tô A (mỗi hạng một trang riêng) |
| Học phí | /#hoc-phi | Neo tới bảng học phí trên trang chủ |
| Thi thử online | thi.laixeanninh.vn | Subdomain riêng, bộ 600 câu ô tô |
| Tập lái xe máy A1, A | /dang-ky-tap-lai-xe-may/ | Đăng ký tập sân |
| Tin tức | /tin-tuc/ | Blog, có chuyên mục “Kinh nghiệm thi & luật mới” |
| Hỏi đáp | /hoi-dap/ | FAQ theo nhóm chủ đề |
| Liên hệ | /lien-he/ | Địa chỉ, bản đồ, hotline |

### Bố cục trang chủ (theo thứ tự)

1. Banner + giá nổi bật (“Ô tô hạng B trọn gói từ 15,9 triệu”)
2. Giới thiệu trường
3. Số liệu uy tín (năm kinh nghiệm, tỉ lệ đậu, điểm đánh giá Google)
4. Vì sao chọn chúng tôi (4 ý)
5. Thẻ khóa học (B, A1, A, C1/C)
6. Bảng học phí và so sánh hạng bằng
7. Lộ trình 5 bước
8. Lịch khai giảng
9. Thanh toán học phí (tài khoản trường)
10. Cơ sở vật chất
11. Đội ngũ giáo viên
12. Đánh giá học viên
13. Câu hỏi thường gặp (10 câu)
14. Form đăng ký tư vấn
15. Tin tức mới (3 bài)
16. Footer: liên kết nhanh, liên kết hạng bằng, địa chỉ, hotline, giờ làm việc, Facebook

### Bố cục trang chi tiết hạng B

Giới thiệu khóa, Vì sao nên học (6 ý), Học phí, Thanh toán an toàn, Địa điểm, Chương trình học, Lịch khai giảng, So sánh số sàn và số tự động, Quyền lợi, Quy trình 6 bước, Điều kiện và hồ sơ, Hình ảnh, FAQ, Form đăng ký, Đánh giá, Bài liên quan.

### Chức năng hiện có

- Form tư vấn: Họ tên\*, SĐT/Zalo\*, Nơi ở, Hạng bằng (chọn), Lời nhắn\*, nút Gửi. Không có tài khoản học viên, không thanh toán online.
- Nút gọi (tel:) và Zalo (zalo.me), hai hotline tách theo ô tô và xe máy.
- Thi thử lý thuyết online trên subdomain riêng.
- Blog tin tức, FAQ, bản đồ.

### Luồng đăng ký trên web mẫu

Khách điền form tư vấn → nhân viên gọi lại → nộp hồ sơ và đóng đợt 1 tại văn phòng (9 triệu với hạng B) → học lý thuyết, sa hình, đường trường → thi → nhận GPLX trên VNeTraffic sau 3–5 ngày. Web chỉ thu lead; mọi bước sau làm ngoài web.

## Đối chiếu nội dung với quy định hiện hành

Phần lớn thông tin hạng bằng và độ tuổi trên web mẫu đúng, nhưng các nội dung về thi sát hạch đã lỗi thời sau ngày 1/7/2026 và sẽ lỗi thời tiếp từ 1/3/2027. Lưu ý: Luật Trật tự, an toàn giao thông đường bộ 2024 (Luật 36/2024/QH15) có hiệu lực từ **1/1/2025**, không phải 1/1/2026.

Khung pháp lý đang áp dụng (12/2026):

- Luật Trật tự, an toàn giao thông đường bộ 2024: hạng GPLX (Điều 57), điểm GPLX (Điều 58), độ tuổi (Điều 59).
- Đào tạo: [Thông tư 14/2025/TT-BXD](https://www.sggp.org.vn/nhung-quy-dinh-moi-ve-dao-tao-lai-xe-post803158.html), hiệu lực 1/9/2025, bãi bỏ Thông tư 35/2024/TT-BGTVT; được sửa bởi [Thông tư 17/2026/TT-BXD](https://datafiles.chinhphu.vn/cpp/files/vbpq/2026/4/17-bxd.pdf), hiệu lực 1/7/2026.
- Sát hạch, cấp GPLX (Bộ Công an): [Thông tư 108/2026/TT-BCA](https://tienphong.vn/quy-dinh-moi-ve-sat-hach-lai-xe-tang-so-luong-cau-hoi-ly-thuyet-post1855861.tpo), hiệu lực 1/7/2026, thay Thông tư 12/2025/TT-BCA.
- Phí, lệ phí: [Thông tư 154/2025/TT-BTC](https://tuoitre.vn/thong-tin-ve-phi-sat-hach-lai-xe-moi-doi-voi-cac-hang-tu-ngay-1-1-2026-20260103120002755.htm), áp dụng từ 1/1/2026, thay Thông tư 37/2023/TT-BTC.
- Sức khỏe: Thông tư 36/2024/TT-BYT, hiệu lực 1/1/2025.

| Nội dung | Web mẫu đang ghi | Quy định hiện hành | Đánh giá | Nguồn |
| --- | --- | --- | --- | --- |
| Bài thi mô phỏng | Lộ trình có "mô phỏng tình huống" như một phần thi | Từ 1/7/2026 bỏ bài sát hạch mô phỏng. Mô phỏng vẫn là bài **kiểm tra hoàn thành khóa** tại trung tâm (đạt từ 5,0) | Lỗi thời | [Tiền Phong](https://tienphong.vn/quy-dinh-moi-ve-sat-hach-lai-xe-tang-so-luong-cau-hoi-ly-thuyet-post1855861.tpo), [VOV](https://vov.vn/xa-hoi/bo-bai-thi-mo-phong-sat-hach-lai-xe-tu-ngay-172026-post1310108.vov), [TT 17/2026](https://datafiles.chinhphu.vn/cpp/files/vbpq/2026/4/17-bxd.pdf) |
| Thứ tự thi | Không nêu | Thi tuần tự: ô tô lý thuyết → sa hình → đường trường; phải đạt phần trước mới thi phần sau. Quy định cũ (trượt lý thuyết vẫn thi tiếp) đã hết | Bổ sung | [Tiền Phong](https://tienphong.vn/quy-dinh-moi-ve-sat-hach-lai-xe-tang-so-luong-cau-hoi-ly-thuyet-post1855861.tpo) |
| Đề lý thuyết hạng B | Bộ 600 câu để ôn | Đến 28/2/2027: 30 câu, 20 phút, đạt 27/30. Từ 1/3/2027: 50 câu, 33 phút, đạt 45/50 | **Dự án chốt 09/12/2026: dùng quy định cũ (30 câu, 20 phút, đạt 27/30), không áp mốc 1/3/2027** (BR20) | [Tiền Phong](https://tienphong.vn/quy-dinh-moi-ve-sat-hach-lai-xe-tang-so-luong-cau-hoi-ly-thuyet-post1855861.tpo) |
| Đề lý thuyết A1 | 25 câu, 19 phút, đạt 21 | Đúng đến 28/2/2027. Từ 1/3/2027: 40 câu, 27 phút, đạt 36/40 | Sắp lỗi thời | [Tiền Phong](https://tienphong.vn/quy-dinh-moi-ve-sat-hach-lai-xe-tang-so-luong-cau-hoi-ly-thuyet-post1855861.tpo) |
| Thi đường trường ô tô | Không nêu | Từ 1/3/2027: tuyến tối thiểu 5 km, đủ ngã ba, ngã tư, vòng xuyến, đèn, lối người đi bộ; 12 bài sát hạch | Bổ sung | [Tiền Phong](https://tienphong.vn/quy-dinh-moi-ve-sat-hach-lai-xe-tang-so-luong-cau-hoi-ly-thuyet-post1855861.tpo) |
| Chương trình đào tạo hạng B | 2,5–3 tháng; đường trường 810 km (số sàn), 710 km (tự động) | 196 giờ (136 lý thuyết, 60 thực hành gồm 34 sân, 24 đường, 2 cabin); 950 km (240 sân, 710 đường). Lý thuyết được học từ xa, tự học có hướng dẫn; phải dự ít nhất 70% | Cần sửa số liệu, xem điểm chưa chắc | [TT 17/2026](https://datafiles.chinhphu.vn/cpp/files/vbpq/2026/4/17-bxd.pdf), [SGGP](https://www.sggp.org.vn/nhung-quy-dinh-moi-ve-dao-tao-lai-xe-post803158.html) |
| Chương trình C1 | Khoảng 4 tháng | Số sàn 237 giờ; 1.050 km. Không có C1 số tự động (chốt 09/12/2026, BR23) | Bổ sung | [TT 17/2026](https://datafiles.chinhphu.vn/cpp/files/vbpq/2026/4/17-bxd.pdf) |
| Hạng B1, B2 | Không cấp mới B1, B2 từ 1/1/2025; B2 cũ dùng đến hết hạn | Đúng về B2. Nhưng **B1 vẫn tồn tại**, nay là hạng mô tô 3 bánh, không phải ô tô số tự động. B gộp B1 (ô tô) và B2 cũ | Đúng một phần, cần sửa câu chữ | [LuatVietnam](https://luatvietnam.vn/giao-thong/thay-doi-ve-giay-phep-lai-xe-tu-01-01-2025-863-100494-article.html) |
| Độ tuổi | 18 tuổi (A1, A, B, C1); 21 tuổi (C) | Đúng. Bổ sung: 24 tuổi D1, D2, C1E, CE; 27 tuổi D, D1E, D2E, DE; lái xe khách trên 29 chỗ tối đa 57 (nam), 55 (nữ) | Đúng | [LuatVietnam](https://luatvietnam.vn/tin-van-ban-moi/quy-dinh-ve-do-tuoi-duoc-cap-giay-phep-lai-xe-tung-hang-tu-01-01-2025-186-99699-article.html) |
| Thời hạn GPLX | Không nêu | A1, A, B1 không thời hạn; B, C1 10 năm; C, D1, D2, D và hạng E 5 năm | Bổ sung | [LuatVietnam](https://luatvietnam.vn/giao-thong/thay-doi-ve-giay-phep-lai-xe-tu-01-01-2025-863-100494-article.html) |
| Điểm GPLX | Không nêu | 12 điểm/GPLX; hết điểm phải chờ ít nhất 6 tháng, thi kiến thức pháp luật để phục hồi | Bổ sung | [LuatVietnam](https://luatvietnam.vn/giao-thong/thay-doi-ve-giay-phep-lai-xe-tu-01-01-2025-863-100494-article.html) |
| GPLX quá hạn | Không nêu | Quá hạn dưới 30 ngày được cấp lại, không thi lại lý thuyết; trên 30 ngày phải thi lại | Bổ sung | [An ninh Thủ đô](https://anninhthudo.vn/8-diem-moi-quan-trong-trong-sat-hach-cap-lai-giay-phep-lai-xe-post667682.antd) |
| Phí thi A1, A | 245.000đ sát hạch và cấp bằng | Lý thuyết 60.000 + thực hành 70.000 + lệ phí cấp GPLX 115.000 = 245.000đ | Đúng | [Tuổi Trẻ](https://tuoitre.vn/thong-tin-ve-phi-sat-hach-lai-xe-moi-doi-voi-cac-hang-tu-ngay-1-1-2026-20260103120002755.htm) |
| Phí thi hạng B | Gộp trong học phí | Lý thuyết 100.000 + sa hình 350.000 + đường 80.000 + cấp GPLX 115.000 = 645.000đ (bỏ phí mô phỏng 100.000 do bỏ bài thi) | Ghi rõ khi tách phí | [Tuổi Trẻ](https://tuoitre.vn/thong-tin-ve-phi-sat-hach-lai-xe-moi-doi-voi-cac-hang-tu-ngay-1-1-2026-20260103120002755.htm) |
| Ảnh hồ sơ | 3×4 nền trắng | Ảnh GPLX đổi nền xanh sang nền trắng | Đúng | [An ninh Thủ đô](https://anninhthudo.vn/8-diem-moi-quan-trong-trong-sat-hach-cap-lai-giay-phep-lai-xe-post667682.antd) |
| Nhận GPLX | Trên VNeTraffic sau 3–5 ngày | Thủ tục rút ngắn từ 1/7/2026 (đổi GPLX từ 5 còn 2,5 ngày; tích hợp dữ liệu từ 3 ngày còn 2 giờ với tài khoản VNeTraffic mức 2) | Gần đúng, nên ghi "theo thông báo của CSGT" | [Tiền Phong](https://tienphong.vn/quy-dinh-moi-ve-sat-hach-lai-xe-tang-so-luong-cau-hoi-ly-thuyet-post1855861.tpo) |
| Sức khỏe | "Đủ sức khỏe theo quy định", khám tại bệnh viện | Theo Thông tư 36/2024/TT-BYT; khám tại cơ sở y tế đủ điều kiện | Đúng, cần dẫn văn bản | [LuatVietnam](https://luatvietnam.vn/y-te/thong-tu-36-2024-tt-byt-tieu-chuan-suc-khoe-doi-voi-nguoi-lai-xe-nguoi-dieu-khien-xe-may-chuyen-dung-373779-d1.html) |

Tất cả nguồn trong bảng là báo chí và trang tổng hợp đã mở ngày 08/12/2026, trừ Thông tư 17/2026 (bản PDF trên Cổng Chính phủ). Trước khi bảo vệ, nên đối chiếu lại với văn bản gốc trên vbpl.vn.

## Cấu trúc hệ thống và sitemap Minh Huy

Hệ thống gồm bốn khu vực giao diện. Các route dưới đây là cấu trúc đề xuất để triển khai trên Next.js; có thể điều chỉnh cách đặt route nhưng không được làm mất chức năng và quyền tương ứng.

### 1. Website công khai

| Trang | Đường dẫn | Nội dung chính | Ưu tiên |
|---|---|---|---|
| Trang chủ | `/` | Banner, giới thiệu, khóa học, học phí, lộ trình, lịch, giáo viên, FAQ, đăng ký, tin mới | Bắt buộc |
| Khóa học hạng B | `/khoa-hoc/hang-b` | Điều kiện, hồ sơ, chương trình, học phí, lịch, quy trình | Bắt buộc |
| Khóa học hạng C1 | `/khoa-hoc/hang-c1` | Điều kiện, hồ sơ, chương trình, học phí, lịch, quy trình | Bắt buộc |
| Học phí | `/hoc-phi` | Bảng học phí, các đợt thanh toán, khoản phí liên quan | Bắt buộc |
| Lịch khai giảng | `/lich-khai-giang` | Danh sách khóa/đợt sắp mở, số chỗ, đăng ký | Bắt buộc |
| Quy định mới | `/quy-dinh-moi` | Thông tin pháp luật có ngày cập nhật và nguồn | Bắt buộc |
| Đăng ký học | `/dang-ky` | Form đăng ký tư vấn/khóa học | Bắt buộc |
| Tra cứu đăng ký | `/tra-cuu` | Tra cứu hạn chế bằng mã đăng ký và SĐT; không hiển thị dữ liệu nhạy cảm | Nên có |
| Thi thử giới thiệu | `/thi-thu` | Giới thiệu và/hoặc cho phép thi thử theo chính sách truy cập | Bắt buộc |
| Tin tức | `/tin-tuc`, `/tin-tuc/[slug]` | Bài viết, chuyên mục | Bắt buộc |
| Hỏi đáp | `/hoi-dap` | FAQ theo nhóm | Bắt buộc |
| Giới thiệu | `/gioi-thieu` | Trung tâm, giáo viên, cơ sở vật chất có dữ liệu thật | Nên có |
| Liên hệ | `/lien-he` | Địa chỉ, bản đồ, hotline, giờ làm việc | Bắt buộc |

### 2. Cổng học viên — STUDENT

| Trang | Đường dẫn | Nội dung |
|---|---|---|
| Dashboard | `/student/dashboard` | Tổng quan khóa học và tiến độ cá nhân |
| Khóa học của tôi | `/student/courses` | Khóa B/C1 đã đăng ký, lớp/đợt, giáo viên |
| Học lý thuyết | `/student/theory` | Danh sách chương, bài học và tài liệu |
| Chi tiết bài học | `/student/theory/[lessonId]` | Nội dung bài học và ghi nhận hoàn thành |
| Luyện tập | `/student/practice-questions` | Luyện câu hỏi theo chương/chủ đề |
| Thi thử | `/student/exams` | Thi thử, chấm điểm và lịch sử |
| Tiến độ học | `/student/progress` | Tiến độ lý thuyết và tổng quan đào tạo |
| Lịch học | `/student/schedule` | Lịch học lý thuyết/thực hành |
| Thực hành | `/student/driving-practice` | Buổi thực hành, điểm danh, nhận xét, tiến độ |
| DAT | `/student/dat` | Dữ liệu DAT của chính học viên |
| Học phí | `/student/payments` | Khoản phải đóng, giao dịch, biên nhận |
| Hồ sơ cá nhân | `/student/profile` | Thông tin cá nhân và hồ sơ cần thiết |
| Thông báo | `/student/notifications` | Thông báo trung tâm/giáo viên |

### 3. Cổng giáo viên — TEACHER

| Trang | Đường dẫn | Nội dung |
|---|---|---|
| Dashboard | `/teacher/dashboard` | Tổng quan học viên được phân công và lịch |
| Học viên của tôi | `/teacher/students` | Danh sách học viên đang phụ trách |
| Hồ sơ học viên | `/teacher/students/[studentId]` | Hồ sơ và toàn bộ thông tin đào tạo được phép xem |
| Tiến độ lý thuyết | `/teacher/theory-progress` | Tiến độ học, kết quả luyện tập/thi thử |
| Lịch thực hành | `/teacher/schedule` | Lịch thực hành và lịch được phân công |
| Buổi thực hành | `/teacher/driving-practice` | Điểm danh, nội dung, thời lượng, nhận xét |
| DAT | `/teacher/dat` | Dữ liệu DAT của học viên được phân công |
| Báo cáo | `/teacher/reports` | Báo cáo tiến độ học viên phụ trách |
| Thông báo | `/teacher/notifications` | Thông báo và trao đổi với học viên |

### 4. Khu vực quản trị và nhân viên

Các role nội bộ đăng nhập qua khu vực quản trị dùng chung, nhưng menu và API được giới hạn theo role.

| Trang | Đường dẫn đề xuất | Quyền chính |
|---|---|---|
| Dashboard | `/admin/dashboard` | ADMIN; dashboard giới hạn theo role cho nhân viên |
| Tài khoản | `/admin/users` | ADMIN |
| Hồ sơ học viên | `/admin/students` | ADMIN; quyền liên quan cho CONSULTANT |
| Giáo viên | `/admin/teachers` | ADMIN |
| Phân công giáo viên | `/admin/assignments` | ADMIN |
| Khóa học/chương trình | `/admin/courses` | ADMIN |
| Lớp/đợt khai giảng | `/admin/classes` | ADMIN |
| Học liệu lý thuyết | `/admin/learning-content` | ADMIN |
| Ngân hàng câu hỏi | `/admin/questions` | ADMIN |
| Kết quả thi thử | `/admin/exam-results` | ADMIN; TEACHER chỉ xem học viên được giao |
| Lịch/buổi thực hành | `/admin/driving-practice` | ADMIN |
| Xe | `/admin/vehicles` | ADMIN |
| Nhà cung cấp/thiết bị DAT | `/admin/dat/providers`, `/admin/dat/devices` | ADMIN |
| Nhập và đồng bộ DAT | `/admin/dat/imports`, `/admin/dat/sessions` | ADMIN |
| Báo cáo DAT | `/admin/dat/reports` | ADMIN |
| Tuyển sinh | `/admin/registrations` | ADMIN, CONSULTANT theo quyền |
| Học phí/giao dịch | `/admin/payments` | ADMIN, ACCOUNTANT theo quyền |
| Tin tức/FAQ | `/admin/posts`, `/admin/faqs` | ADMIN |
| Báo cáo toàn trung tâm | `/admin/reports` | ADMIN |
| Cấu hình | `/admin/settings` | ADMIN |

Consultant và Accountant có thể dùng các màn hình nghiệp vụ thuộc `/admin` nhưng không được suy ra rằng họ có toàn quyền chỉ vì cùng route. Backend phải kiểm tra role/permission cho từng API và từng bản ghi.

### Thành phần giao diện dùng chung

- Website công khai: header, menu, hotline, CTA đăng ký, nút gọi/Zalo, footer.
- Student portal: sidebar học viên, thông tin khóa học, thông báo và tiến độ.
- Teacher portal: sidebar giáo viên, danh sách học viên phụ trách, lịch và báo cáo.
- Admin workspace: sidebar theo quyền, bảng dữ liệu, bộ lọc, biểu mẫu và nhật ký thao tác.
- Responsive cho desktop, tablet, mobile; ưu tiên thao tác học viên trên điện thoại.

## Danh sách chức năng và luồng nghiệp vụ

### A. Chức năng website công khai và tuyển sinh

| Mã | Chức năng | Mô tả | Mức |
|---|---|---|---|
| PUB01 | Xem khóa học/học phí | Trang B, C1 và bảng học phí lấy từ CSDL | Bắt buộc |
| PUB02 | Xem lịch khai giảng | Khóa/đợt sắp mở, ngày và số chỗ | Bắt buộc |
| PUB03 | Đăng ký tư vấn | Họ tên, SĐT, hạng bằng, lời nhắn | Bắt buộc |
| PUB04 | Đăng ký khóa học | Thông tin cá nhân, hạng, khóa, hồ sơ và đồng ý xử lý dữ liệu | Bắt buộc |
| PUB05 | Hướng dẫn hồ sơ | Hiển thị danh mục hồ sơ và hướng dẫn | Bắt buộc |
| PUB06 | Tra cứu hồ sơ cơ bản | Mã đăng ký + SĐT; chỉ hiện trạng thái không nhạy cảm | Nên có |
| PUB07 | Tin tức/FAQ | Danh sách, chi tiết, danh mục và tìm kiếm | Bắt buộc |
| PUB08 | Liên hệ | Gọi, Zalo, bản đồ và biểu mẫu | Bắt buộc |

### B. Chức năng học viên — STUDENT

| Mã | Chức năng | Mô tả | Mức |
|---|---|---|---|
| ST01 | Đăng nhập/tài khoản | Truy cập tài khoản cá nhân, đổi/reset mật khẩu | Bắt buộc |
| ST02 | Dashboard cá nhân | Khóa học, giáo viên, lịch và tiến độ tổng quan | Bắt buộc |
| ST03 | Xem khóa học | Xem khóa/lớp đã được ghi danh | Bắt buộc |
| ST04 | Học lý thuyết | Truy cập chương, bài học và tài liệu do trung tâm cung cấp | Bắt buộc |
| ST05 | Ghi nhận tiến độ lý thuyết | Ghi nhận bài/chương đã hoàn thành theo quy tắc được cấu hình | Bắt buộc |
| ST06 | Luyện tập | Luyện câu hỏi theo chương/chủ đề | Bắt buộc |
| ST07 | Thi thử | Thi có thời gian, chấm điểm, câu điểm liệt theo cấu hình, lưu lịch sử. Cấu trúc đề B và C1 theo BR20; tiến độ là làm đủ bộ đề (BR21) | Bắt buộc |
| ST08 | Theo dõi kết quả lý thuyết | Xem kết quả và lịch sử luyện tập/thi thử | Bắt buộc |
| ST09 | Lịch học | Xem lịch lý thuyết và thực hành của bản thân | Bắt buộc |
| ST10 | Theo dõi thực hành | Xem buổi học, điểm danh, nhận xét, kỹ năng và tiến độ | Bắt buộc |
| ST11 | Theo dõi DAT | Xem thời gian/quãng đường/dữ liệu được đồng bộ hoặc nhập có kiểm soát | Bắt buộc về nghiệp vụ; phụ thuộc nguồn dữ liệu |
| ST12 | Học phí | Xem khoản phải đóng, đã đóng, còn nợ và biên nhận | Bắt buộc |
| ST13 | Hồ sơ cá nhân | Xem thông tin, trạng thái hồ sơ của chính mình | Bắt buộc |
| ST14 | Thông báo | Nhận thông báo từ trung tâm/giáo viên | Nên có |

### C. Chức năng giáo viên — TEACHER

| Mã | Chức năng | Mô tả | Mức |
|---|---|---|---|
| TE01 | Đăng nhập | Tài khoản giáo viên | Bắt buộc |
| TE02 | Dashboard | Tổng số học viên được phân công, lịch và cảnh báo | Bắt buộc |
| TE03 | Quản lý học viên phụ trách | Xem danh sách và hồ sơ học viên được Admin phân công | Bắt buộc |
| TE04 | Theo dõi lý thuyết | Xem tiến độ, bài học, luyện tập và kết quả thi thử | Bắt buộc |
| TE05 | Quản lý lịch thực hành | Xem lịch, xác nhận và ghi nhận buổi học; Admin tạo lịch (BR03) | Bắt buộc |
| TE06 | Ghi nhận buổi thực hành | Điểm danh, nội dung, thời lượng, nhận xét và kỹ năng | Bắt buộc |
| TE07 | Theo dõi DAT | Xem dữ liệu DAT của học viên được phân công | Bắt buộc về nghiệp vụ; phụ thuộc nguồn dữ liệu |
| TE08 | Thông báo học viên | Gửi thông báo cho học viên phụ trách | Nên có |
| TE09 | Báo cáo | Báo cáo tiến độ học viên phụ trách | Bắt buộc |
| TE10 | Yêu cầu điều chỉnh | Gửi yêu cầu thay đổi phân công hoặc hiệu chỉnh dữ liệu có kiểm soát | Nên có |

### D. Chức năng Admin — ADMIN

| Mã | Chức năng | Mô tả | Mức |
|---|---|---|---|
| AD01 | Đăng nhập/phân quyền | Quản lý năm role ADMIN, CONSULTANT, ACCOUNTANT, TEACHER, STUDENT | Bắt buộc |
| AD02 | Quản lý tài khoản | Tạo, khóa, mở khóa, cấp lại tài khoản | Bắt buộc |
| AD03 | Quản lý học viên | Hồ sơ và quá trình đào tạo toàn trung tâm | Bắt buộc |
| AD04 | Quản lý giáo viên | Hồ sơ, trạng thái, lịch làm việc | Bắt buộc |
| AD05 | Phân công giáo viên | Gán học viên/lớp cho giáo viên, theo dõi lịch sử | Bắt buộc |
| AD06 | Quản lý khóa học/lớp | Hạng, khóa, đợt khai giảng, sĩ số | Bắt buộc |
| AD07 | Quản lý học liệu | Chương, bài, tài liệu, nội dung lý thuyết | Bắt buộc |
| AD08 | Quản lý thi thử | Ngân hàng câu hỏi, cấu hình đề, kết quả | Bắt buộc |
| AD09 | Quản lý thực hành | Lịch, buổi học, xe, giáo viên, đánh giá | Bắt buộc |
| AD10 | Quản lý DAT | Nhà cung cấp, thiết bị, nhập/đồng bộ, phiên và báo cáo DAT | Bắt buộc về nghiệp vụ |
| AD11 | Quản lý tuyển sinh | Hồ sơ, trạng thái, lịch sử, ghi chú | Bắt buộc |
| AD12 | Quản lý học phí | Học phí, các đợt thu, công nợ | Bắt buộc |
| AD13 | Quản lý giao dịch | PayOS, tiền mặt, webhook, đối soát | Bắt buộc |
| AD14 | Nội dung website | Bài viết, danh mục, FAQ, SEO | Bắt buộc |
| AD15 | Báo cáo | Tuyển sinh, học tập, thực hành, DAT và doanh thu | Bắt buộc |
| AD16 | Nhật ký hệ thống | Theo dõi thao tác và thay đổi quan trọng | Bắt buộc |

### E. Chức năng CONSULTANT và ACCOUNTANT

| Role | Chức năng |
|---|---|
| CONSULTANT | Quản lý lead, đăng ký tư vấn, liên hệ, ghi chú, hồ sơ tuyển sinh, cập nhật trạng thái tuyển sinh được cấp quyền, hướng dẫn hồ sơ |
| ACCOUNTANT | Quản lý các khoản phải thu, đợt thanh toán, ghi nhận tiền mặt, theo dõi PayOS, biên nhận, công nợ và đối soát |

### Luồng nghiệp vụ tổng thể

1. Khách truy cập website công khai và gửi đăng ký tư vấn/đăng ký khóa học.
2. CONSULTANT tiếp nhận, liên hệ và xử lý hồ sơ tuyển sinh.
3. Admin kiểm tra/duyệt hồ sơ, ghi danh học viên vào khóa/lớp/đợt khai giảng và kích hoạt tài khoản `STUDENT`.
4. Admin phân công giáo viên `TEACHER` cho học viên hoặc lớp.
5. Học viên đăng nhập, xem khóa học, lịch, học liệu và bắt đầu học lý thuyết.
6. Học viên luyện tập/thi thử; hệ thống lưu kết quả và tiến độ.
7. Giáo viên theo dõi học viên được phân công, quản lý lịch và ghi nhận buổi thực hành.
8. Dữ liệu DAT được đồng bộ qua API, nhập từ file hoặc ghi nhận thủ công có phân loại nguồn. Hệ thống liên kết dữ liệu với học viên, giáo viên, xe và phiên thực hành phù hợp.
9. Học viên xem tiến độ lý thuyết, thực hành và DAT của chính mình; giáo viên xem nhóm học viên được phân công; Admin giám sát toàn trung tâm.
10. ACCOUNTANT quản lý các khoản thu và đối soát. Học viên xem giao dịch của mình.
11. Admin theo dõi báo cáo tổng hợp và xử lý các ngoại lệ.

## Quản lý đào tạo lý thuyết, thực hành và DAT

### 1. Đào tạo lý thuyết

- Admin quản lý cấu trúc chương, bài học, tài liệu và nội dung được trung tâm cung cấp.
- Học viên truy cập học liệu, luyện câu hỏi theo chủ đề/chương và thi thử.
- Hệ thống lưu lịch sử truy cập/hoàn thành bài học theo quy tắc đã định nghĩa, kết quả luyện tập và lịch sử thi thử.
- Giáo viên được xem tiến độ lý thuyết và kết quả của học viên được phân công.
- Admin xem và báo cáo toàn trung tâm.
- Tiến độ phần trăm phải có công thức rõ ràng (ví dụ số bài đã hoàn thành/tổng bài được giao); không được đồng nhất việc mở một bài với việc đã học đạt yêu cầu.
- Kết quả thi thử là dữ liệu luyện tập, không tự động được xem là kết quả sát hạch chính thức.
- Điều kiện lý thuyết để bàn giao sang Trường: hoàn thành >= 70% bài học **và** thi thử đạt (B >= 27/30, C1 >= 32/35) (BR17).
- Kết quả thi chỉ có Đậu và Thi lại ("Chưa đạt"), không có "Rớt". Học viên chưa đạt được báo trong thông báo trên web (BR22).

### 2. Đào tạo thực hành

- Admin quản lý xe, giáo viên, lịch thực hành và phân công.
- Giáo viên quản lý lịch và ghi nhận buổi thực hành của học viên được giao theo quyền.
- Mỗi buổi thực hành có thể ghi nhận học viên, giáo viên, xe, ngày giờ, nội dung, thời lượng, điểm danh, nhận xét và kết quả kỹ năng.
- Học viên xem lịch, các buổi đã ghi nhận và nhận xét được phép công khai cho mình.
- Dữ liệu ghi nhận thủ công phải được gắn nhãn nguồn và người tạo.
- Nếu dữ liệu thực hành được đối chiếu với DAT, hệ thống phải liên kết được phiên thực hành với dữ liệu DAT liên quan; không tự suy diễn khi thiếu khóa đối chiếu.

### 3. Quản lý và theo dõi DAT

**Mục tiêu:** Quản lý dữ liệu thực hành DAT liên quan đến học viên, giáo viên, xe và khóa học; cho phép Admin giám sát, giáo viên theo dõi học viên được phân công và học viên xem dữ liệu của chính mình.

#### Chức năng dự kiến

- Quản lý nhà cung cấp/nguồn dữ liệu DAT.
- Quản lý thiết bị DAT và liên kết thiết bị với xe theo dữ liệu thực tế.
- Tiếp nhận dữ liệu DAT từ nguồn được hỗ trợ.
- Ghi nhận phiên thực hành, thời điểm, thời lượng, quãng đường và các trường dữ liệu mà nhà cung cấp thực sự cung cấp.
- Lưu lịch sử nhập, đồng bộ, lỗi và trạng thái xử lý.
- Đối chiếu dữ liệu DAT với học viên, giáo viên, xe, khóa học và buổi thực hành.
- Báo cáo theo học viên, giáo viên, xe, lớp/khóa và khoảng thời gian.
- Cảnh báo dữ liệu thiếu, trùng, không khớp hoặc chưa được xác minh.
- Cho phép học viên xem dữ liệu DAT cá nhân.
- Cho phép giáo viên xem dữ liệu của học viên được phân công.
- Cho phép Admin xem, nhập, đồng bộ, đối chiếu và xử lý ngoại lệ.

#### Phương án nguồn dữ liệu

Nhà cung cấp DAT của trung tâm hiện **chưa được xác định**. Vì vậy, hệ thống cần thiết kế lớp tích hợp độc lập nguồn (provider adapter) và hỗ trợ ba phương án:

1. **API nhà cung cấp:** Tích hợp khi có tài liệu API, thông tin xác thực, quyền truy cập và môi trường kiểm thử.
2. **Nhập Excel/CSV:** Nhập file do phần mềm/nhà cung cấp DAT xuất ra; có bước kiểm tra định dạng, trùng lặp, lỗi và đối chiếu học viên/xe.
3. **Nhập thủ công có kiểm soát:** Dùng khi chưa có API/file. Phải ghi rõ người nhập, thời điểm nhập, nguồn và trạng thái xác minh; không gắn nhãn dữ liệu này là dữ liệu DAT tự động/chính thức.

#### Nguyên tắc dữ liệu DAT

- Không giả định có API hoặc khả năng theo dõi GPS thời gian thực.
- Không tự tạo dữ liệu DAT thực tế để demo rồi ghi nhận như dữ liệu thật.
- Lưu nguồn dữ liệu, mã tham chiếu bên ngoài (nếu có), thời gian nhận, trạng thái xử lý và lịch sử nhập.
- Dữ liệu gốc đã nhận/import phải được bảo toàn; hiệu chỉnh thực hiện bằng bản ghi điều chỉnh có audit log, không âm thầm ghi đè dữ liệu gốc.
- Có cơ chế chống nhập trùng/idempotency theo mã bản ghi nguồn hoặc khóa đối chiếu phù hợp.
- Báo cáo phải phân biệt dữ liệu đã đồng bộ, dữ liệu đã đối chiếu, dữ liệu nhập thủ công và dữ liệu chưa xác minh.
- Chỉ hiển thị bản đồ/hành trình GPS nếu nhà cung cấp thực sự cung cấp trường dữ liệu này và trung tâm có quyền sử dụng.
- Không tuyên bố hệ thống đáp ứng báo cáo DAT chính thức hoặc quy chuẩn quản lý đào tạo khi chưa xác minh yêu cầu và nguồn dữ liệu có thẩm quyền.

## Luồng đăng ký, ghi danh và phân công giáo viên

- Khách hàng gửi đăng ký tư vấn/đăng ký học.
- CONSULTANT tiếp nhận và xử lý hồ sơ tuyển sinh.
- Admin duyệt hồ sơ, xác định khóa/lớp/đợt khai giảng và ghi danh.
- Hệ thống tạo/kích hoạt tài khoản `STUDENT` theo quy trình cấp tài khoản an toàn.
- Admin phân công giáo viên `TEACHER` phụ trách học viên hoặc lớp.
- Hệ thống lưu lịch sử phân công: ai phân công, thời gian, giáo viên cũ/mới và lý do thay đổi.
- Giáo viên chỉ nhìn thấy học viên đang được phân công.
- Nếu thay đổi giáo viên, quyền truy cập của giáo viên cũ phải được cập nhật theo thời điểm và chính sách lưu lịch sử.
- Trạng thái tuyển sinh và trạng thái đào tạo là hai nhóm trạng thái riêng, không gộp thành một trường tùy tiện.
- Tám trạng thái hồ sơ tuyển sinh đã chốt ngày 09/12/2026: [DATABASE.md](DATABASE.md) mục 11.2.

## Công nghệ, cơ sở dữ liệu và kế hoạch
Công nghệ đã chốt: **Next.js + NestJS + PostgreSQL + Prisma + PayOS**. Dùng Visual Studio Code làm IDE và Claude Code hỗ trợ phát triển. Frontend công khai, cổng học viên, cổng giáo viên và workspace nội bộ có thể dùng chung ứng dụng Next.js nhưng phân tách route, layout và quyền truy cập.

| Lớp | Công nghệ | Ghi chú |
|---|---|---|
| IDE | Visual Studio Code | Môi trường phát triển |
| AI hỗ trợ lập trình | Claude Code | Làm theo CLAUDE.md, SRS và skill dự án |
| Frontend | Next.js App Router, TypeScript, Tailwind CSS | Website công khai, Student, Teacher và Admin |
| Backend | NestJS, TypeScript | REST API theo module |
| ORM | Prisma | Schema, migration, query và transaction |
| Database | PostgreSQL | Lưu hồ sơ, đào tạo, DAT, tài chính và nội dung |
| Authentication | JWT, Passport, bcrypt | Phân quyền năm role; ưu tiên cookie an toàn cho web nếu kiến trúc chọn phù hợp |
| Authorization | RBAC + kiểm tra quyền theo tài nguyên | Teacher chỉ truy cập học viên được phân công; Student chỉ truy cập dữ liệu mình |
| Validation | class-validator ở NestJS và validation tương ứng ở Next.js | Kiểm tra dữ liệu đầu vào |
| Payment | PayOS, SDK `@payos/node` | API key chỉ nằm ở Backend; xác thực webhook |
| Email | Nodemailer + SMTP hoặc Resend | Xác nhận đăng ký, thông báo và biên nhận |
| Chống spam | Cloudflare Turnstile + `@nestjs/throttler` | Form công khai và giới hạn tần suất |
| API docs | Swagger (`@nestjs/swagger`) | Tài liệu API |
| Testing | Jest, Supertest, Playwright | Unit, integration, API và E2E |
| DAT integration | Provider adapter + API/CSV/manual import | Phụ thuộc nhà cung cấp DAT thực tế |
| Deployment | Vercel + Render/Railway/VPS + Docker | PostgreSQL, HTTPS, backup và webhook |

### Cấu trúc module Backend dự kiến

```text
apps/api/src/
├── auth/
├── users/
├── roles-permissions/
├── students/
├── teachers/
├── teacher-assignments/
├── consultants/
├── accountants/
├── courses/
├── classes/
├── intakes/
├── enrollments/
├── registrations/
├── learning-content/
├── learning-progress/
├── questions/
├── exams/
├── exam-attempts/
├── driving-practice/
├── vehicles/
├── dat/
│   ├── providers/
│   ├── devices/
│   ├── imports/
│   ├── records/
│   ├── sessions/
│   └── reports/
├── payments/
├── posts/
├── categories/
├── faqs/
├── notifications/
├── reports/
├── audit-logs/
└── common/
```

### Cấu trúc Frontend dự kiến

```text
apps/web/
├── app/
│   ├── (public)/
│   ├── (auth)/
│   ├── student/
│   ├── teacher/
│   ├── admin/
│   ├── consultant/
│   └── accountant/
├── components/
│   ├── public/
│   ├── student/
│   ├── teacher/
│   ├── admin/
│   └── shared/
├── lib/
├── hooks/
├── services/
└── types/
```

### Bảng dữ liệu chính dự kiến

Đây là danh mục thực thể ở mức phân tích nghiệp vụ; schema cuối cùng phải được thiết kế ERD và duyệt trước migration.

| Nhóm | Bảng/thực thể dự kiến | Mục đích |
|---|---|---|
| Tài khoản/phân quyền | `users`, `roles` hoặc enum role, `audit_logs` | Tài khoản, role, lịch sử thao tác |
| Hồ sơ người dùng | `student_profiles`, `teacher_profiles`, `staff_profiles` | Thông tin theo từng nhóm người dùng |
| Tuyển sinh | `registrations`, `registration_logs` | Lead, hồ sơ đăng ký và lịch sử trạng thái |
| Khóa/lớp | `license_classes`, `courses`, `intakes`, `classes`, `enrollments` | Hạng B/C1, khóa học, lớp, ghi danh |
| Phân công | `teacher_assignments` | Liên kết giáo viên với học viên/lớp và lưu lịch sử |
| Học liệu | `learning_modules`, `lessons`, `learning_resources` | Chương, bài học, tài liệu |
| Tiến độ lý thuyết | `student_lesson_progress`, `learning_activity_logs` | Theo dõi hoàn thành và hoạt động học |
| Thi thử | `questions`, `answers`, `exam_configs`, `exam_attempts`, `exam_attempt_answers` | Ngân hàng câu hỏi, cấu hình đề, lần thi và đáp án |
| Lịch/thực hành | `practice_schedules`, `practice_sessions`, `practice_evaluations` | Lịch, buổi học, điểm danh, thời lượng và đánh giá |
| Xe | `vehicles` | Danh mục xe và thông tin liên quan |
| DAT | `dat_providers`, `dat_devices`, `dat_import_jobs`, `dat_raw_records`, `dat_sessions`, `dat_adjustment_logs` | Nguồn, thiết bị, nhập dữ liệu, dữ liệu gốc, phiên và hiệu chỉnh |
| Thanh toán | `fee_installments`, `payments`, `payment_receipts` | Các đợt học phí, giao dịch và biên nhận |
| Nội dung | `posts`, `categories`, `faqs` | Tin tức và hỏi đáp |
| Thông báo | `notifications`, `notification_reads` | Gửi và theo dõi thông báo |
| Cấu hình | `settings` | Hotline, địa chỉ, cấu hình hệ thống |

#### Ràng buộc dữ liệu và bảo mật

- Dùng khóa chính, khóa ngoại, unique constraint và index phù hợp.
- Quan hệ `teacher_assignments` phải lưu lịch sử phân công, không chỉ lưu một `teacher_id` cố định trên hồ sơ học viên.
- Tách thông tin xác thực trong `users` khỏi hồ sơ nghiệp vụ của học viên/giáo viên.
- Mọi truy vấn Student phải giới hạn theo user đang đăng nhập.
- Mọi truy vấn Teacher phải giới hạn theo quan hệ phân công còn hiệu lực.
- ADMIN có quyền xem toàn bộ dữ liệu; CONSULTANT và ACCOUNTANT chỉ xem đúng dữ liệu phục vụ nghiệp vụ.
- CCCD, ngày sinh, địa chỉ và dữ liệu cá nhân nhạy cảm phải có kiểm soát truy cập, logging phù hợp và không trả về API công khai.
- Không lưu mật khẩu dạng rõ; dùng hash an toàn.
- Dữ liệu DAT gốc cần lưu nguồn và dấu vết nhập/đồng bộ; chỉnh sửa cần audit log.
- Giao dịch thanh toán phải có order code duy nhất và idempotency khi xử lý webhook.
- Dùng transaction cho nghiệp vụ nhiều bước có cập nhật liên quan.
- Không chạy migration phá hủy dữ liệu trên môi trường thật nếu chưa có backup và phê duyệt.

### Thanh toán PayOS

Giữ nguyên nguyên tắc thanh toán đã chốt:

1. Học viên chọn đóng 50% hoặc đóng đủ học phí của hạng đã đăng ký ngay sau khi đăng ký, hoặc đóng phần còn lại trước khi thi.
2. NestJS tạo bản ghi `payments` trạng thái chờ với `orderCode` duy nhất.
3. Backend gọi PayOS tạo payment link, học viên quét VietQR.
4. PayOS gửi webhook về NestJS; backend xác thực chữ ký, đối chiếu `orderCode` và số tiền.
5. Chỉ webhook hợp lệ mới được cập nhật trạng thái đã thanh toán.
6. Webhook lặp phải được xử lý idempotent.
7. Return URL/Cancel URL chỉ hiển thị trạng thái đọc từ database, không tự xác nhận giao dịch.
8. ACCOUNTANT quản lý đối soát; STUDENT chỉ xem giao dịch của chính mình; ADMIN xem toàn bộ.

### Kế hoạch triển khai đề xuất

Do phạm vi đã mở rộng từ website thu nhận đăng ký thành hệ thống đào tạo có Student Portal, Teacher Portal và DAT, kế hoạch cần tăng từ 10 tuần lên **12 tuần dự kiến**. Thời gian thực tế phụ thuộc việc cung cấp nội dung học liệu và xác định nguồn dữ liệu DAT.

| Tuần | Giai đoạn | Công việc chính |
|---|---|---|
| 1 | Chốt yêu cầu | SRS, role/permission, workflow tuyển sinh/đào tạo, sitemap |
| 2 | Thiết kế | UI/UX, ERD, PostgreSQL, kiến trúc monorepo, khởi tạo Next.js/NestJS |
| 3 | Nền tảng | Auth, năm role, RBAC, users, profiles, audit log |
| 4 | Website công khai | Trang chủ, khóa học, học phí, lịch, tin tức, FAQ, liên hệ |
| 5 | Tuyển sinh | Đăng ký, hồ sơ, trạng thái, ghi danh, cấp tài khoản Student |
| 6 | Student Portal | Dashboard, khóa học, học liệu lý thuyết, tiến độ, luyện tập |
| 7 | Thi thử và Teacher Portal | Ngân hàng câu hỏi, thi thử, phân công giáo viên, hồ sơ học viên |
| 8 | Thực hành | Lịch thực hành, buổi học, điểm danh, nhận xét, xe |
| 9 | DAT | Khảo sát nhà cung cấp, adapter, import Excel/CSV, mapping và báo cáo cơ bản |
| 10 | Tài chính | Học phí, PayOS, webhook, Accountant workspace, đối soát |
| 11 | Tích hợp/kiểm thử | Kiểm thử quyền, Student/Teacher/Admin, DAT, thanh toán, bảo mật |
| 12 | Hoàn thiện | Deploy, backup, tài liệu sử dụng, báo cáo, slide bảo vệ |

Nếu chưa xác định được nhà cung cấp DAT vào tuần 9, hoàn thành cơ chế import CSV/Excel và quy trình nhập thủ công có kiểm soát; không giả lập API hoặc tuyên bố kết nối DAT thật.

## Điểm chưa chắc cần xác nhận

### Về pháp lý (chưa kiểm chứng được bằng văn bản gốc)

- [x] (Đã chốt 09/12/2026: mốc km B 810/710 và C1 825 khớp Thông tư 17/2026/TT-BXD, bỏ CHỜ XÁC MINH cho km; giờ DAT giữ 12/20/24, BR08.) Hạng B còn tách "số sàn 810 km" và "số tự động 710 km" không? Bảng của Thông tư 17/2026 mà mình đọc chỉ có một cột hạng B (710 km đường), và cột được suy ra từ bố cục bảng. Cần mở Thông tư 14/2025/TT-BXD và văn bản hợp nhất 27/VBHN-BXD trên moc.gov.vn. **Dự án đã chốt dùng 810 km (số sàn) ngày 09/12/2026 (BR08); phần đối chiếu văn bản gốc vẫn còn mở.**
- [x] (Đã chốt 09/12/2026, BR20, BR21: một bộ 600 câu dùng chung B và C1; B 20 bộ đề, C1 18 bộ đề lặp câu; dùng quy định đề cũ cho cả hai hạng.) Bộ câu hỏi lý thuyết ô tô hiện hành có còn là 600 câu, và bộ mới áp dụng từ 1/3/2027 có bao nhiêu câu: chưa tìm được nguồn. Nên ghi "bộ câu hỏi do Cục CSGT ban hành" thay vì ghi cứng số câu.
- [ ] Số hiệu nghị định về đào tạo, sát hạch hiệu lực 1/7/2026: VOV ghi Nghị định 94/2026/NĐ-CP; chưa mở được văn bản.
- [ ] Thời hạn giá trị giấy khám sức khỏe lái xe theo Thông tư 36/2024/TT-BYT: chưa mở được trang nguồn, không đưa số cụ thể lên web.
- [ ] Ngày 1/7/2026 của Thông tư 108/2026/TT-BCA lấy từ báo; nên xác nhận trên vbpl.vn hoặc bocongan.gov.vn.

### Về đồ án (cần Minh/trung tâm xác nhận)

- [ ] Xác định nhà cung cấp DAT hiện tại của trung tâm; xin tài liệu API, quyền truy cập hoặc định dạng file xuất dữ liệu. Chưa có thông tin này thì chỉ triển khai adapter và import CSV/Excel/nhập thủ công có kiểm soát.
- [ ] Xác định xe nào có thiết bị DAT, mã thiết bị và cách ánh xạ thiết bị với xe/học viên/giáo viên.
- [ ] Xác nhận cách tính tiến độ lý thuyết: tính theo bài học hoàn thành, thời lượng học, bài kiểm tra hay kết hợp. Không lấy lượt mở bài làm tiêu chí hoàn thành.
- [ ] Cung cấp học liệu lý thuyết thật (chương, bài, tài liệu, video nếu có) và nguồn/bản quyền sử dụng.
- [ ] Xác nhận giáo viên được phân công theo từng học viên hay theo lớp; tài liệu hiện chọn mô hình Admin phân công và giáo viên quản lý học viên được giao.
- [ ] Xác nhận cách giáo viên tạo lịch thực hành: giáo viên tự tạo trong phạm vi được cấp hay Admin tạo và giáo viên xác nhận.
- [ ] Xác nhận quy trình ghi nhận buổi thực hành, điểm danh, đánh giá kỹ năng và người có quyền điều chỉnh.
- [x] Tám trạng thái hồ sơ tuyển sinh: đã chốt ngày 09/12/2026, xem [DATABASE.md](DATABASE.md) mục 11.2.
- [x] Giá gói C1: 18.500.000đ, gồm 1 giờ tập sa hình (BR06).
- [ ] Minh bổ sung email, Zalo, Facebook, tên miền, sân tập, số xe, thông tin cabin, ảnh giáo viên, logo và ảnh cơ sở.
- [ ] Không sao chép chữ, ảnh, logo hoặc số liệu từ laixeanninh.vn; chỉ tham khảo bố cục và trải nghiệm.
- [x] Tài khoản Student: Admin tạo tài khoản và mật khẩu ban đầu sau khi duyệt hồ sơ (BR01).
- [ ] Xác nhận thông báo gửi qua email, SMS, Zalo hay chỉ thông báo trong hệ thống ở phiên bản đầu.

Cập nhật 09/12/2026 (BR19 đến BR24): trung tâm không tổ chức thi chính thức; cấu trúc đề B/C1 theo quy định cũ; một bộ 600 câu dùng chung, C1 18 bộ đề lặp câu; kết quả Đậu/Thi lại; bỏ gói C1 số tự động; chỉ ADMIN xem CCCD đầy đủ; mốc km DAT đã khớp văn bản.

Đã cập nhật phạm vi ngày 08/12/2026: hạng B và C1; website công khai tham khảo bố cục laixeanninh.vn nhưng không sao chép; hệ thống có năm role `ADMIN`, `CONSULTANT`, `ACCOUNTANT`, `TEACHER`, `STUDENT`; có cổng học viên, cổng giáo viên, quản lý lý thuyết, thi thử, thực hành và theo dõi DAT theo nguồn dữ liệu có thể xác minh; Admin quản lý toàn trung tâm; giáo viên quản lý học viên được phân công; học viên theo dõi quá trình học của chính mình. Stack: Next.js, NestJS, PostgreSQL, Prisma, PayOS. Thanh toán online theo hai đợt 50% hoặc đóng đủ một lần. Nguồn DAT thực tế chưa xác định; việc tích hợp tự động phụ thuộc nhà cung cấp/API hoặc file dữ liệu thực tế.

## Nguyên tắc triển khai và nghiệm thu

1. Đọc `CLAUDE.md`, `SRS.md`, `BUSINESS_RULES.md`, `DATABASE.md` trước khi code từng module.
2. Thực hiện theo vòng lặp: Analyze → Plan → Implement → Test → Review.
3. Không triển khai nhiều module lớn trong một prompt; mỗi module phải có tiêu chí nghiệm thu.
4. Không tự ý đổi năm role chuẩn: `ADMIN`, `CONSULTANT`, `ACCOUNTANT`, `TEACHER`, `STUDENT`.
5. Không tự ý thay đổi schema PostgreSQL, enum role, foreign key hoặc migration đã duyệt.
6. Không cho `STUDENT` hoặc `TEACHER` truy cập dữ liệu ngoài phạm vi. Các hạn chế này phải được thực thi ở Backend.
7. Phải kiểm thử quyền truy cập bằng tài khoản thuộc từng role và kiểm thử truy cập chéo ID (IDOR).
8. Dữ liệu DAT phải gắn nhãn nguồn, trạng thái đồng bộ/xác minh và lịch sử nhập. Không giả lập kết nối nhà cung cấp.
9. Không đưa API key, mật khẩu, CCCD hoặc dữ liệu cá nhân thật vào mã nguồn, prompt công khai hay Git.
10. Chỉ dùng dữ liệu mẫu đã được đánh dấu rõ ràng là seed/test; không hiển thị dữ liệu mẫu thành dữ liệu thật của trung tâm.
11. Các thay đổi về nghiệp vụ, role, tiến độ đào tạo, dữ liệu DAT hoặc thanh toán phải được cập nhật vào tài liệu trước khi triển khai.
12. Mỗi giai đoạn phải có báo cáo file thay đổi, kết quả build/test, lỗi tồn đọng và các nội dung cần người quản lý xác nhận.

## Nguồn

- [laixeanninh.vn – Trang chủ](https://laixeanninh.vn/), [Hạng B](https://laixeanninh.vn/bang-lai-xe-o-to-hang-b/), [Hỏi đáp](https://laixeanninh.vn/hoi-dap/)
- [Thông tư 17/2026/TT-BXD (Cổng Chính phủ)](https://datafiles.chinhphu.vn/cpp/files/vbpq/2026/4/17-bxd.pdf)
- [Tiền Phong – Thông tư 108/2026/TT-BCA](https://tienphong.vn/quy-dinh-moi-ve-sat-hach-lai-xe-tang-so-luong-cau-hoi-ly-thuyet-post1855861.tpo)
- [VOV – Bỏ bài thi mô phỏng từ 1/7/2026](https://vov.vn/xa-hoi/bo-bai-thi-mo-phong-sat-hach-lai-xe-tu-ngay-172026-post1310108.vov)
- [An ninh Thủ đô – 8 điểm mới sát hạch](https://anninhthudo.vn/8-diem-moi-quan-trong-trong-sat-hach-cap-lai-giay-phep-lai-xe-post667682.antd)
- [Tuổi Trẻ – Phí sát hạch từ 1/1/2026](https://tuoitre.vn/thong-tin-ve-phi-sat-hach-lai-xe-moi-doi-voi-cac-hang-tu-ngay-1-1-2026-20260103120002755.htm)
- [SGGP – Thông tư 14/2025/TT-BXD](https://www.sggp.org.vn/nhung-quy-dinh-moi-ve-dao-tao-lai-xe-post803158.html)
- [LuatVietnam – Độ tuổi cấp GPLX](https://luatvietnam.vn/tin-van-ban-moi/quy-dinh-ve-do-tuoi-duoc-cap-giay-phep-lai-xe-tung-hang-tu-01-01-2025-186-99699-article.html)
- [LuatVietnam – Thay đổi về GPLX từ 2025](https://luatvietnam.vn/giao-thong/thay-doi-ve-giay-phep-lai-xe-tu-01-01-2025-863-100494-article.html)
- [LuatVietnam – Thông tư 36/2024/TT-BYT](https://luatvietnam.vn/y-te/thong-tu-36-2024-tt-byt-tieu-chuan-suc-khoe-doi-voi-nguoi-lai-xe-nguoi-dieu-khien-xe-may-chuyen-dung-373779-d1.html)
