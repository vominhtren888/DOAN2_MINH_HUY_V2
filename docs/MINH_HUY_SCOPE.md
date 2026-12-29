> **BẢN CŨ, KHÔNG DÙNG.** Đã được thay bằng [Minh_Huy_File_Chot_Trien_Khai_v2.md](Minh_Huy_File_Chot_Trien_Khai_v2.md). Giữ lại để đối chiếu lịch sử.

# File chốt triển khai – Website Trung tâm đào tạo lái xe ô tô Minh Huy (Đồ án 2)

Dec 8, 2026 · @Minh Trên

## Tóm tắt và phạm vi đồ án

Đồ án xây website giới thiệu và nhận đăng ký học, thi bằng lái ô tô cho **Trung tâm đào tạo lái xe Minh Huy**, lấy bố cục của laixeanninh.vn làm mẫu nhưng nội dung pháp lý cập nhật đến tháng 12/2026. Website gồm phần công khai (giới thiệu, khóa học, học phí, lịch khai giảng, tin tức, hỏi đáp, đăng ký) và trang quản trị (quản lý đăng ký, khóa học, bài viết).

Hạng bằng đưa vào phạm vi: **B** (ô tô con, gộp B1 và B2 cũ) và **C1** (tải 3,5 đến 7,5 tấn). Không làm xe máy A1, A.

Trong phạm vi:

- Website công khai, responsive cho điện thoại.
- Form đăng ký tư vấn và đăng ký khóa học, lưu vào CSDL, thông báo cho quản trị.
- Trang quản trị: đăng ký học viên, khóa học/học phí, lịch khai giảng, bài viết, FAQ.
- Thi thử lý thuyết (bộ câu hỏi mẫu, chấm điểm tự động). Thanh toán học phí online qua PayOS (mã VietQR, xác nhận tự động bằng webhook).

Ngoài phạm vi: hoàn tiền tự động, kết nối hệ thống sát hạch của Bộ Công an, quản lý giờ học DAT/cabin.

## Thông tin Trung tâm Minh Huy

Web dùng thông tin thật của trung tâm do Minh cung cấp ngày 08/12/2026; các ô "Chờ bổ sung" cần có trước tuần 3.

| Thông tin | Giá trị |
| --- | --- |
| Tên hiển thị | Trung tâm đào tạo lái xe ô tô Minh Huy |
| Địa chỉ | 20B/8 Khóm 21, Phường Bạc Liêu, Tỉnh Cà Mau |
| Hotline | 0813 005 590 |
| Giờ làm việc | Linh hoạt (ghi trên web: "Linh hoạt, gọi trước khi đến") |
| Học phí hạng B | 16.500.000đ trọn gói, đã gồm lệ phí thi, khám sức khỏe và 1 giờ tập sa hình |
| Học phí hạng C1 | 18.000.000đ, đã gồm lệ phí thi và khám sức khỏe (chờ Minh xác nhận: có lên 18.500.000đ kèm 1 giờ sa hình như hạng B không) |
| Các đợt đóng | Đợt 1: 50% ngay khi đăng ký (B 8.250.000đ, C1 9.000.000đ). Đợt 2: 50% còn lại trước khi thi (B 8.250.000đ, C1 9.000.000đ). Đóng đủ ở đợt 1 thì không có đợt 2. Cả hai đợt thanh toán online được |
| Phí phát sinh | Giá thuê sân tập sa hình thêm (ngoài giờ đã gồm trong gói): hạng B 400.000đ/giờ, hạng C1 500.000đ/giờ, học viên tự thuê, không bắt buộc |
| Lịch khai giảng | Ngày 1–15 hằng tháng |
| Thời gian học | 2,5–3 tháng |
| Giáo viên | Lê Trần Gia Huy |
| Tài khoản PayOS | Trung tâm đã có; khóa API Minh đưa vào biến môi trường khi triển khai, không ghi vào tài liệu |
| Giấy phép đào tạo lái xe (số, ngày cấp) | Chờ bổ sung, không bắt buộc |
| Email, Zalo (có trùng hotline?), Facebook, tên miền | Chờ bổ sung |
| Địa điểm sân tập, số xe, cabin | Chờ bổ sung |
| Ảnh giáo viên, logo, ảnh cơ sở | Chờ bổ sung |

Số liệu uy tín và tỉ lệ đậu chỉ đăng khi trung tâm có số liệu thật; không ghi số ước lượng.

## Phân tích web mẫu laixeanninh.vn

Web mẫu là một trang landing dài (one-page) kèm vài trang con cho từng hạng bằng; mọi trang đều dồn về một form tư vấn và nút gọi/Zalo. Số liệu dưới đây đọc trực tiếp từ [trang chủ](https://laixeanninh.vn/), [trang hạng B](https://laixeanninh.vn/bang-lai-xe-o-to-hang-b/) và [Hỏi đáp](https://laixeanninh.vn/hoi-dap/) ngày 08/12/2026.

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
| Đề lý thuyết hạng B | Bộ 600 câu để ôn | Đến 28/2/2027: 30 câu, 20 phút. Từ 1/3/2027: 50 câu, 33 phút, đạt 45/50 | Cần thêm mốc 1/3/2027 | [Tiền Phong](https://tienphong.vn/quy-dinh-moi-ve-sat-hach-lai-xe-tang-so-luong-cau-hoi-ly-thuyet-post1855861.tpo) |
| Đề lý thuyết A1 | 25 câu, 19 phút, đạt 21 | Đúng đến 28/2/2027. Từ 1/3/2027: 40 câu, 27 phút, đạt 36/40 | Sắp lỗi thời | [Tiền Phong](https://tienphong.vn/quy-dinh-moi-ve-sat-hach-lai-xe-tang-so-luong-cau-hoi-ly-thuyet-post1855861.tpo) |
| Thi đường trường ô tô | Không nêu | Từ 1/3/2027: tuyến tối thiểu 5 km, đủ ngã ba, ngã tư, vòng xuyến, đèn, lối người đi bộ; 12 bài sát hạch | Bổ sung | [Tiền Phong](https://tienphong.vn/quy-dinh-moi-ve-sat-hach-lai-xe-tang-so-luong-cau-hoi-ly-thuyet-post1855861.tpo) |
| Chương trình đào tạo hạng B | 2,5–3 tháng; đường trường 810 km (số sàn), 710 km (tự động) | 196 giờ (136 lý thuyết, 60 thực hành gồm 34 sân, 24 đường, 2 cabin); 950 km (240 sân, 710 đường). Lý thuyết được học từ xa, tự học có hướng dẫn; phải dự ít nhất 70% | Cần sửa số liệu, xem điểm chưa chắc | [TT 17/2026](https://datafiles.chinhphu.vn/cpp/files/vbpq/2026/4/17-bxd.pdf), [SGGP](https://www.sggp.org.vn/nhung-quy-dinh-moi-ve-dao-tao-lai-xe-post803158.html) |
| Chương trình C1 | Khoảng 4 tháng | Số tự động 228 giờ; số sàn 237 giờ; 1.050 km | Bổ sung | [TT 17/2026](https://datafiles.chinhphu.vn/cpp/files/vbpq/2026/4/17-bxd.pdf) |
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

## Cấu trúc trang web Minh Huy

Web Minh Huy giữ khung của web mẫu (landing dài + trang con theo hạng bằng) và thêm ba trang mà web mẫu thiếu: Quy định mới, Tra cứu đăng ký, và trang quản trị.

| Trang | Đường dẫn | Nội dung chính | Ưu tiên |
| --- | --- | --- | --- |
| Trang chủ | / | Banner + giá, giới thiệu, số liệu, vì sao chọn, thẻ khóa học, bảng học phí, lộ trình, lịch khai giảng, giáo viên, đánh giá, FAQ ngắn, form đăng ký, tin mới | Bắt buộc |
| Khóa học hạng B | /khoa-hoc/hang-b | Xe được lái, điều kiện, hồ sơ, chương trình 196 giờ, học phí, lịch, quy trình, FAQ, form | Bắt buộc |
| Khóa học hạng C1 | /khoa-hoc/hang-c1 | Như trên, chương trình 228/237 giờ | Bắt buộc |
| Học phí | /hoc-phi | Bảng học phí theo gói, phí sát hạch và lệ phí nhà nước tách riêng, các đợt đóng, tài khoản trung tâm | Bắt buộc |
| Lịch khai giảng | /lich-khai-giang | Danh sách khóa sắp mở, số chỗ còn, nút đăng ký vào khóa | Bắt buộc |
| Quy định mới | /quy-dinh-moi | Hạng bằng, độ tuổi, thời hạn, điểm GPLX, thi tuần tự, mốc 1/3/2027, có ngày cập nhật và dẫn văn bản | Bắt buộc |
| Đăng ký học | /dang-ky | Form đăng ký đầy đủ (mục Danh sách chức năng) | Bắt buộc |
| Tra cứu đăng ký | /tra-cuu | Nhập SĐT + mã đăng ký để xem trạng thái hồ sơ | Nên có |
| Thi thử lý thuyết | /thi-thu | Đề ngẫu nhiên 30 câu (và chế độ 50 câu từ 1/3/2027), câu điểm liệt, chấm điểm | Nên có |
| Tin tức | /tin-tuc, /tin-tuc/\[slug\] | Bài viết, chuyên mục | Bắt buộc |
| Hỏi đáp | /hoi-dap | FAQ theo nhóm: học phí, hồ sơ, thi, sau khi có bằng | Bắt buộc |
| Giới thiệu | /gioi-thieu | Trung tâm, cơ sở vật chất, đội ngũ giáo viên | Nên có |
| Liên hệ | /lien-he | Địa chỉ, bản đồ, hotline, giờ làm việc, form liên hệ | Bắt buộc |
| Quản trị | /admin | Đăng nhập, dashboard, quản lý đăng ký, khóa học, lịch, bài viết, FAQ, câu hỏi thi thử | Bắt buộc |

Thành phần dùng chung: header có menu và hotline, nút nổi Gọi/Zalo, footer có liên kết nhanh, địa chỉ, giờ làm việc, dòng "Thông tin pháp lý cập nhật ngày …".

## Danh sách chức năng và luồng đăng ký

Khác biệt chính so với web mẫu: đăng ký gắn với một khóa khai giảng cụ thể, có mã đăng ký và trạng thái hồ sơ mà học viên tự tra cứu được.

### Chức năng phía khách

| Mã | Chức năng | Mô tả | Mức |
| --- | --- | --- | --- |
| F01 | Xem khóa học, học phí | Trang hạng B, C1, bảng học phí lấy từ CSDL | Bắt buộc |
| F02 | Xem lịch khai giảng | Khóa sắp mở, ngày, số chỗ còn | Bắt buộc |
| F03 | Đăng ký tư vấn nhanh | Họ tên, SĐT/Zalo, hạng bằng, lời nhắn | Bắt buộc |
| F04 | Đăng ký khóa học | Họ tên, ngày sinh (kiểm tra đủ 18 tuổi với B, C1 tính đến ngày dự thi), SĐT, email, số CCCD, địa chỉ, hạng, loại hộp số, khóa khai giảng, GPLX đang có, đồng ý xử lý dữ liệu cá nhân; cấp mã đăng ký | Bắt buộc |
| F05 | Danh mục hồ sơ cần chuẩn bị | Hiện sau khi đăng ký và gửi qua email | Bắt buộc |
| F06 | Tra cứu trạng thái | SĐT + mã đăng ký; xem cả các đợt học phí đã đóng | Nên có |
| F07 | Thi thử lý thuyết | Đề ngẫu nhiên, hẹn giờ, câu điểm liệt, xem đáp án | Nên có |
| F08 | Tin tức, FAQ, tìm kiếm | Danh sách, chi tiết, chuyên mục | Bắt buộc |
| F09 | Gọi/Zalo/bản đồ | Nút nổi, Google Maps nhúng | Bắt buộc |
| F10 | Thanh toán học phí online | Chọn đợt cần đóng, chuyển sang trang thanh toán PayOS (quét VietQR), quay về trang kết quả; biên nhận gửi qua email | Bắt buộc |

### Chức năng quản trị

| Mã | Chức năng | Mô tả | Mức |
| --- | --- | --- | --- |
| A01 | Đăng nhập, phân quyền | Quản trị viên, nhân viên tư vấn, kế toán | Bắt buộc |
| A02 | Quản lý đăng ký | Lọc theo hạng, khóa, trạng thái; đổi trạng thái; ghi chú cuộc gọi; xuất Excel | Bắt buộc |
| A03 | Quản lý khóa học, học phí | Hạng, gói, giá, các đợt đóng và số tiền từng đợt | Bắt buộc |
| A04 | Quản lý lịch khai giảng | Ngày, sĩ số, số chỗ còn | Bắt buộc |
| A05 | Quản lý bài viết, FAQ | Trình soạn thảo, ảnh, SEO | Bắt buộc |
| A06 | Quản lý ngân hàng câu hỏi | Nhập câu, đáp án, đánh dấu điểm liệt | Nên có |
| A07 | Thông báo đăng ký mới | Email cho nhân viên | Bắt buộc |
| A08 | Thống kê | Số đăng ký theo ngày, hạng, trạng thái; doanh thu theo tháng | Nên có |
| A09 | Quản lý thanh toán | Danh sách giao dịch PayOS, trạng thái (chờ, đã trả, hủy, hết hạn), ghi nhận tiền mặt tại văn phòng, đối soát | Bắt buộc |

### Luồng đăng ký

Hồ sơ đi qua các trạng thái do nhân viên cập nhật; học viên thấy trạng thái qua trang Tra cứu (sơ đồ bên dưới).

&#91;embedded content: luồng đăng ký · 8 trạng thái hồ sơ\]

Hai bước đầu do nhân viên tư vấn xử lý; từ "Đã xếp lớp" trở đi trung tâm cập nhật theo tiến độ khóa. Trạng thái "Hủy" đặt được ở mọi bước trước "Đang học". Thi sát hạch đi tuần tự, trượt phần nào thì thi lại phần đó.

## Công nghệ, cơ sở dữ liệu và kế hoạch

Công nghệ đã chốt: backend **NestJS** (REST API) và **PostgreSQL**; frontend **Next.js** cho cả trang công khai lẫn trang quản trị, vì Next.js render sẵn HTML tốt cho SEO trang khóa học và cùng TypeScript với NestJS. Thanh toán qua **PayOS**.

| Lớp | Công nghệ | Ghi chú |
| --- | --- | --- |
| Frontend công khai + quản trị | Next.js (App Router), TypeScript, Tailwind CSS | Trang công khai render phía server (SEO); khu /admin dùng bảng và form (ví dụ thư viện shadcn/ui) |
| Backend | NestJS, TypeScript | Module: auth, courses, intakes, registrations, payments, posts, faqs, quiz |
| ORM | Prisma (hoặc TypeORM) | Migration và seed dữ liệu mẫu |
| CSDL | PostgreSQL |  |
| Xác thực quản trị | JWT (@nestjs/jwt, Passport), mật khẩu bcrypt, phân quyền theo vai trò |  |
| Kiểm tra dữ liệu | class-validator ở NestJS, cùng quy tắc ở form Next.js | Ví dụ: SĐT 10 số, CCCD 12 số, đủ 18 tuổi |
| Thanh toán | PayOS, SDK [@payos/node](https://app.unpkg.com/@payos/node@2.0.3/files/README.md) | Khóa PayOS chỉ nằm ở backend (biến môi trường) |
| Email | Nodemailer + SMTP (Gmail) hoặc Resend | Xác nhận đăng ký, biên nhận thanh toán |
| Chống spam form | Cloudflare Turnstile + giới hạn tần suất (@nestjs/throttler) |  |
| Tài liệu API | Swagger (@nestjs/swagger) | Dùng được khi bảo vệ |
| Triển khai | Frontend: Vercel. Backend + CSDL: Render, Railway hoặc VPS, chạy Docker | Webhook PayOS cần URL HTTPS công khai |

### Bảng dữ liệu chính

| Bảng | Trường chính |
| --- | --- |
| license\_classes | mã hạng (B, C1), tên, xe được lái, tuổi tối thiểu, thời hạn, giờ đào tạo, km |
| courses | hạng, gói (số sàn/tự động), học phí, mô tả |
| fee\_installments | khóa học, thứ tự đợt, số tiền, thời điểm phải đóng |
| intakes | khóa học, ngày khai giảng, sĩ số, số chỗ còn, trạng thái |
| registrations | mã đăng ký, họ tên, ngày sinh, SĐT, email, CCCD, địa chỉ, khóa khai giảng, trạng thái, ghi chú, ngày tạo |
| registration\_logs | đăng ký, trạng thái cũ, trạng thái mới, người đổi, thời gian |
| payments | đăng ký, đợt, orderCode (số, duy nhất), số tiền, kênh (PayOS/tiền mặt), trạng thái, mã giao dịch, link thanh toán, thời gian tạo và thanh toán, dữ liệu webhook gốc |
| posts, categories, faqs | nội dung tin tức và hỏi đáp |
| questions, answers | ngân hàng câu hỏi thi thử, câu điểm liệt |
| users | tài khoản quản trị, vai trò |
| settings | hotline, địa chỉ, ngày cập nhật pháp lý |

CCCD và ngày sinh là dữ liệu cá nhân: chỉ nhân viên đăng nhập mới xem được, và form cần ô đồng ý xử lý dữ liệu (theo quy định bảo vệ dữ liệu cá nhân; chưa tra văn bản cụ thể).

### Thanh toán PayOS

Tiền chỉ được ghi nhận khi webhook PayOS đã xác thực báo về, không dựa vào việc người dùng quay lại trang kết quả.

1. Học viên chọn đóng 50% hoặc đóng đủ học phí của hạng đã đăng ký ngay sau khi đăng ký, hoặc đóng phần còn lại trước khi thi, rồi bấm "Thanh toán"; Next.js gọi API NestJS.
2. NestJS tạo bản ghi payments (trạng thái chờ) với orderCode duy nhất, gọi `payos.paymentRequests.create` với orderCode, số tiền, nội dung, returnUrl, cancelUrl.
3. Học viên được chuyển tới trang PayOS, quét VietQR bằng app ngân hàng.
4. PayOS gọi webhook của NestJS; backend dùng `payos.webhooks.verify` kiểm chữ ký, đối chiếu orderCode và số tiền, chuyển trạng thái đã trả, gửi email biên nhận. Xử lý webhook phải bỏ qua lần gọi trùng.
5. Trang returnUrl/cancelUrl chỉ hiển thị trạng thái đọc từ CSDL.

Khi triển khai: đăng ký URL webhook trong trang quản lý PayOS (hoặc `payos.webhooks.confirm`), và chạy thử bằng số tiền nhỏ vì PayOS chuyển tiền thật vào tài khoản ngân hàng đã liên kết.

### Kế hoạch 10 tuần

1. Tuần 1–2: chốt yêu cầu, thu thập thông tin trung tâm, sơ đồ trang, thiết kế giao diện (Figma), thiết kế CSDL, khởi tạo dự án NestJS và Next.js.
2. Tuần 3–5: API NestJS (khóa học, lịch, bài viết, FAQ) và trang công khai (trang chủ, khóa học, học phí, lịch, quy định mới, tin tức, FAQ, liên hệ).
3. Tuần 6–7: đăng ký, tra cứu, email, trang quản trị, đăng nhập JWT.
4. Tuần 8: thanh toán PayOS (tạo link, webhook, trang kết quả, quản lý giao dịch).
5. Tuần 9: thi thử lý thuyết, kiểm thử, nhập nội dung thật, triển khai.
6. Tuần 10: viết báo cáo, slide bảo vệ.

## Điểm chưa chắc cần xác nhận

### Về pháp lý (chưa kiểm chứng được bằng văn bản gốc)

- [ ] Hạng B còn tách "số sàn 810 km" và "số tự động 710 km" không? Bảng của Thông tư 17/2026 mà mình đọc chỉ có một cột hạng B (710 km đường), và cột được suy ra từ bố cục bảng. Cần mở Thông tư 14/2025/TT-BXD và văn bản hợp nhất 27/VBHN-BXD trên moc.gov.vn.
- [ ] Bộ câu hỏi lý thuyết ô tô hiện hành có còn là 600 câu, và bộ mới áp dụng từ 1/3/2027 có bao nhiêu câu: chưa tìm được nguồn. Nên ghi "bộ câu hỏi do Cục CSGT ban hành" thay vì ghi cứng số câu.
- [ ] Số hiệu nghị định về đào tạo, sát hạch hiệu lực 1/7/2026: VOV ghi Nghị định 94/2026/NĐ-CP; chưa mở được văn bản.
- [ ] Thời hạn giá trị giấy khám sức khỏe lái xe theo Thông tư 36/2024/TT-BYT: chưa mở được trang nguồn, không đưa số cụ thể lên web.
- [ ] Ngày 1/7/2026 của Thông tư 108/2026/TT-BCA lấy từ báo; nên xác nhận trên vbpl.vn hoặc bocongan.gov.vn.

### Về đồ án (Minh quyết)

- [ ] Minh bổ sung các ô "Chờ bổ sung" trong bảng Thông tin Trung tâm Minh Huy (email, Zalo, sân tập, ảnh, logo).
- [ ] Không sao chép chữ, ảnh, logo của laixeanninh.vn; chỉ tham khảo bố cục.

Đã chốt ngày 08/12/2026: chỉ hạng B và C1; backend NestJS, frontend Next.js; dùng thông tin thật của trung tâm; thanh toán online qua PayOS cho cả hai đợt (50% khi đăng ký, 50% trước khi thi, hoặc đóng đủ một lần).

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

## Quyết định bổ sung sau file chốt (08/12/2026)

Mục này thay thế nội dung phía trên khi có khác biệt.

- Học phí C1: **18.500.000đ**, gồm lệ phí thi, khám sức khỏe và 1 giờ tập sa hình; 2 đợt, mỗi đợt 9.250.000đ.
- Dạy cả số sàn và số tự động, cùng giá.
- Cơ sở dữ liệu PostgreSQL đặt trên Neon. ORM là Prisma (không dùng TypeORM).
- Kiểm thử: Jest, Supertest, Playwright. Package manager: npm.
- Làm từng giai đoạn, dừng lại để duyệt sau mỗi giai đoạn.
- Xác nhận lại ngày 08/12/2026: file chốt này (kèm mục quyết định bổ sung) là nguồn dữ liệu của dự án; học phí C1 giữ 18.500.000đ.
