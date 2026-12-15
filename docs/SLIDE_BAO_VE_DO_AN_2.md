# Thiết kế slide bảo vệ Đồ án 2 (17 slide)

Đề tài: Hệ thống website và quản lý đào tạo lái xe ô tô Minh Huy (hạng B và C1). Thời lượng gợi ý: 15 đến 18 phút thuyết trình, 1 phút mỗi slide. Số liệu lấy từ kết quả kiểm thử ngày 15/12/2026 và tài liệu dự án; ảnh thật do người trình bày chụp từ bản chạy (không dùng ảnh bịa). Chỗ ghi **CHỜ XÁC MINH** phải nói rõ là chưa đối chiếu văn bản gốc.

---

## Slide 1. Trang bìa

**Ý trên slide**
- Tên đề tài, tên sinh viên, MSSV, lớp
- Giảng viên hướng dẫn
- Đồ án 2, ngành Công nghệ thông tin, 2026

**Hình/demo:** logo (nếu có logo thật; nếu chưa thì để trống, không dùng logo vẽ tạm) và ảnh trang chủ.

**Lời thuyết trình:** Em xin chào quý thầy cô. Em là [tên], hôm nay em xin trình bày Đồ án 2: hệ thống website và quản lý đào tạo lái xe ô tô cho Trung tâm Minh Huy, chỉ tập trung vào hai hạng B và C1.

---

## Slide 2. Bối cảnh và bài toán

**Ý trên slide**
- Trung tâm tuyển sinh, dạy kèm, liên kết đào tạo với Trường lái xe
- Việc ghi nhận rời rạc: hồ sơ, học phí, lịch tập lái, tiến độ
- Học viên khó theo dõi; dữ liệu cá nhân cần bảo vệ
- Trung tâm không tổ chức thi sát hạch chính thức (BR19)

**Hình/demo:** sơ đồ một dòng: Đăng ký → Tư vấn → Hồ sơ → Học → Thi thử → Bàn giao Trường.

**Lời thuyết trình:** Trung tâm làm ba việc: tuyển sinh, dạy kèm và liên kết với Trường. Trung tâm không tự tổ chức kỳ thi chính thức, nên hệ thống phải theo dõi đủ điều kiện để học viên tự tin đi thi rồi bàn giao danh sách sang Trường. Trước đây các khâu này rời rạc nên dễ nhầm và học viên không thấy mình đang ở đâu.

---

## Slide 3. Mục tiêu và phạm vi

**Ý trên slide**
- Số hóa từ đăng ký đến bàn giao hồ sơ dự thi
- Chỉ hạng B và C1; không làm A1, A
- Mỗi người chỉ thấy dữ liệu của mình
- Thu học phí qua PayOS; thi thử trên bộ 600 câu
- DAT: không giả định có API hay GPS

**Hình/demo:** bảng hai cột "Làm" và "Không làm".

**Lời thuyết trình:** Phạm vi đã chốt với trung tâm: hạng B và C1, gói C1 chỉ số sàn. DAT, tức dữ liệu giám sát giờ và quãng đường, nằm trong phạm vi nhưng nhà cung cấp chưa chốt, nên em thiết kế nhập tay có kiểm soát và import file, giữ nguyên dữ liệu gốc và ghi rõ nguồn.

---

## Slide 4. Người dùng và phân quyền

**Ý trên slide**
- Năm vai trò: ADMIN, CONSULTANT, ACCOUNTANT, TEACHER, STUDENT
- Giáo viên chỉ thấy học viên được phân công
- Học viên chỉ thấy dữ liệu của mình
- CCCD đầy đủ chỉ Admin xem, mỗi lần xem ghi nhật ký

**Hình/demo:** bảng vai trò – quyền chính (từ SRS mục 2.2).

**Lời thuyết trình:** Hệ thống có đúng năm vai trò. Quan trọng là phân quyền kiểm ở backend theo từng bản ghi, không chỉ ẩn menu. Ví dụ tư vấn viên chỉ thấy CCCD dạng che, kế toán không thấy CCCD, giáo viên không thấy học viên ngoài phân công.

---

## Slide 5. Chức năng chính (Use Case)

**Ý trên slide**
- Website công khai: khóa học, học phí, lịch khai giảng, tin tức, thi thử
- Tuyển sinh: đăng ký, tư vấn, 8 trạng thái hồ sơ
- Cổng học viên, cổng giáo viên, quản trị
- Học phí, PayOS, DAT, nhắc nhở, báo cáo

**Hình/demo:** [CHÈN HÌNH: sơ đồ Use Case tổng quát]

**Lời thuyết trình:** Em chia chức năng theo nhóm. Khách xem website và đăng ký; nhân viên tuyển sinh chuyển trạng thái hồ sơ; học viên học, thi thử, xem lịch và đóng học phí; giáo viên ghi nhận buổi thực hành; Admin quản trị toàn bộ.

---

## Slide 6. Quy tắc nghiệp vụ tiêu biểu

**Ý trên slide**
- 28 quy tắc BR01–BR28 lưu trong tài liệu chốt
- BR17: điều kiện dự thi gồm bốn nhóm
- BR21: 600 câu, 20 đề B, 18 đề C1
- BR26: sửa học phí nhưng hồ sơ cũ giữ giá đã chốt
- BR24: quyền xem CCCD
- BR27, BR28: khóa tính năng tới khi đóng đủ Đợt 1

**Hình/demo:** bảng BR17 (lý thuyết, DAT, mô phỏng, học phí).

**Lời thuyết trình:** Em chọn ba quy tắc điển hình. BR17 là điều kiện dự thi: lý thuyết đạt, DAT đủ km và giờ, điểm mô phỏng tại trung tâm từ 5.0, và đã đóng đủ học phí. BR26 cho phép Admin sửa học phí nhưng hồ sơ đã đăng ký giữ giá lúc chốt. BR24 giới hạn ai được xem CCCD. Phần "70% bài học" em đang hiểu là tiến độ bài học; nếu là điểm danh buổi học thì đang chờ xác minh.

---

## Slide 7. Kiến trúc hệ thống

**Ý trên slide**
- Monorepo: `apps/web`, `apps/api`, `packages/shared`
- Next.js + NestJS + Prisma 6 + PostgreSQL
- Web chuyển tiếp `/api/*` sang API: cookie thuộc tên miền web
- Triển khai dự kiến: Vercel, Render/Railway (Docker), PostgreSQL

**Hình/demo:** [CHÈN HÌNH: sơ đồ kiến trúc Trình duyệt → Next.js → NestJS → PostgreSQL, kèm PayOS và nguồn DAT]

**Lời thuyết trình:** Một kho mã chứa web, API và gói dùng chung. Trình duyệt chỉ nói chuyện với web; web chuyển tiếp yêu cầu API sang NestJS nên cookie đăng nhập thuộc tên miền web, an toàn hơn. Cơ sở dữ liệu là PostgreSQL, truy cập bằng Prisma 6.

---

## Slide 8. Phân rã module (từ đồ thị mã nguồn)

**Ý trên slide**
- Backend chia theo nghiệp vụ: xác thực, tuyển sinh, học viên, giáo viên, đề thi, thực hành, DAT, thanh toán, nhắc nhở, báo cáo
- Mỗi module: controller (HTTP) – service (nghiệp vụ) – DTO – test
- Đồ thị tri thức giúp dò quan hệ giữa các tệp

**Hình/demo:** ảnh `graphify-out/graph.html` (chụp màn hình các cụm) hoặc bảng module.

**Lời thuyết trình:** Em dựng đồ thị tri thức từ mã nguồn để xem cấu trúc thật thay vì vẽ tay. Các cụm khớp với phân hệ nghiệp vụ, mỗi module có controller chỉ lo HTTP, service lo nghiệp vụ và truy vấn.

---

## Slide 9. Thiết kế cơ sở dữ liệu

**Ý trên slide**
- 53 model, 28 enum, 9 migration
- Nhóm: tuyển sinh, đào tạo, thi thử, thực hành, DAT, tài chính, nội dung
- Khóa tài khoản thay vì xóa; nhật ký chỉ ghi thêm
- Mốc DAT lưu trong database, không viết cứng

**Hình/demo:** [CHÈN HÌNH: ERD rút gọn các bảng chính: registrations, users, enrollments, payments, exam_attempts]

**Lời thuyết trình:** Lược đồ có 53 bảng chia theo nhóm. Em nhấn mạnh ba quyết định: tài khoản chỉ khóa chứ không xóa; nhật ký và dữ liệu gốc DAT chỉ cho thêm, có trigger chặn sửa xóa; và mọi thay đổi lược đồ đều đi kèm migration mới.

---

## Slide 10. Tuyển sinh và 8 trạng thái hồ sơ

**Ý trên slide**
- Form đăng ký có Turnstile và ô đồng ý xử lý dữ liệu
- CCCD mã hóa AES-256-GCM; kiểm trùng bằng băm
- Bảng chuyển trạng thái, ai được chuyển tới đâu
- Tra cứu hồ sơ bằng mã và số điện thoại

**Hình/demo:** [CHÈN HÌNH CHỤP MÀN HÌNH: form đăng ký] và [CHÈN HÌNH CHỤP MÀN HÌNH: danh sách hồ sơ quản trị]. Demo ngắn: đăng ký → đổi trạng thái.

**Lời thuyết trình:** Khách điền form, qua Turnstile chống tự động hóa. CCCD được mã hóa, không lưu dạng chữ. Hồ sơ đi qua tám trạng thái; một số bước chuyển chỉ Admin được làm, ví dụ nhận đủ hồ sơ.

---

## Slide 11. Học viên: học và thi thử

**Ý trên slide**
- Bài học, tiến độ (học viên tự bấm "Đã học xong")
- Bộ 600 câu, 60 câu điểm liệt, 318 câu có ảnh
- B: 20 bộ đề × 30 câu; C1: 18 bộ đề × 35 câu
- Lộ trình theo bộ đề, câu hay sai, lịch sử
- Khách thi thử được, không lưu lịch sử

**Hình/demo:** [CHÈN HÌNH CHỤP MÀN HÌNH: phòng thi và kết quả]. Lưu ý lộ trình bộ đề chưa kiểm trên trình duyệt (tài khoản TEST chưa xếp lớp): nếu chưa kiểm xong thì không chiếu mục này.

**Lời thuyết trình:** Bộ 600 câu dùng chung cho hai hạng. Hạng B có 20 bộ đề cố định, hạng C1 có 18 bộ đề; vì 600 không chia hết cho 35 nên các đề C1 lặp câu cho đủ 35. Mỗi đề có đúng một câu điểm liệt. Học viên xem lộ trình làm đủ các bộ đề, ôn các câu hay làm sai.

---

## Slide 12. Thực hành, lịch và DAT

**Ý trên slide**
- Lịch thực hành: Admin tạo, giáo viên xác nhận và ghi nhận
- Lịch lý thuyết, chống trùng giờ giáo viên, lớp, phòng, lịch tập lái
- DAT: import CSV/Excel, nhập tay, xác minh, điều chỉnh có nhật ký
- Cộng mọi phiên đã xác minh (BR12); ghi rõ nguồn

**Hình/demo:** [CHÈN HÌNH CHỤP MÀN HÌNH: lịch học] và [CHÈN HÌNH CHỤP MÀN HÌNH: trang DAT].

**Lời thuyết trình:** Hệ thống chặn xếp trùng giờ ở tầng cơ sở dữ liệu chứ không chỉ ở giao diện. DAT chưa có nhà cung cấp thật, nên em giữ nguyên dữ liệu gốc, cho phép điều chỉnh nhưng luôn ghi lại ai sửa, sửa gì, nguồn nào.

---

## Slide 13. Học phí và thanh toán PayOS

**Ý trên slide**
- Số tiền do server tính, không tin số client gửi
- Ghi giao dịch PENDING trước, rồi tạo link PayOS
- Webhook kiểm chữ ký; sai số tiền hoặc mã lạ thì không đổi trạng thái
- Không ghi trùng khi PayOS gửi lại
- Tiền mặt: kế toán ghi trong transaction Serializable
- BR27, BR28: học viên mới duyệt ở trạng thái chờ kích hoạt, chỉ xem và đóng học phí; đóng đủ Đợt 1 (PayOS hoặc Kế toán ghi tiền mặt/chuyển khoản, đóng lẻ nhiều lần) thì tự mở khóa học tập

**Hình/demo:** [CHÈN HÌNH: sơ đồ tuần tự PayOS]. Không chiếu thanh toán thật vì chưa thử với PayOS thật.

**Lời thuyết trình:** Điểm an toàn chính là server luôn tự tính số tiền, trang kết quả chỉ đọc database, và webhook chỉ được tin khi chữ ký hợp lệ. Học viên chưa đóng đủ Đợt 1 bị khóa học tập ở cả API (403) lẫn web; Kế toán ghi thu quầy cũng kích hoạt được, mọi thao tác có nhật ký. Em thừa nhận phần này đã có test với khóa thử, chưa chạy với kênh PayOS thật.

---

## Slide 14. Bảo mật và bảo vệ dữ liệu cá nhân

**Ý trên slide**
- JWT trong cookie HttpOnly, SameSite=Lax, Secure ở production
- Mật khẩu bcrypt; giới hạn đăng nhập sai
- Mỗi yêu cầu kiểm lại tài khoản (bị khóa là 401)
- Phân quyền theo bản ghi + test truy cập chéo ID
- Không commit khóa; chỉ `.env.example`

**Hình/demo:** bảng "ai thấy gì" hoặc ảnh DevTools cho thấy cookie HttpOnly (chụp từ bản chạy).

**Lời thuyết trình:** Token nằm trong cookie HttpOnly nên mã JavaScript không đọc được. Quyền theo bản ghi lọc ngay trong truy vấn, và em có bộ test thử gọi dữ liệu của người khác để chắc rằng bị chặn.

---

## Slide 15. Kiểm thử và kết quả

**Ý trên slide**
- Build: đạt
- Lint: 0 lỗi, 0 cảnh báo
- Unit test: 31/31
- E2E API (Supertest): 349/349, 12 bộ
- E2E trình duyệt (Playwright): 26/26
- Ngày chạy: 15/12/2026

**Hình/demo:** [CHÈN HÌNH CHỤP MÀN HÌNH: kết quả chạy lệnh test trong terminal]

**Lời thuyết trình:** Đây là kết quả chạy thật ngày 15/12/2026. Phần chưa kiểm tra em nêu luôn: webhook PayOS thật, email thật, hiệu năng trên máy chủ thật, và giao diện lộ trình bộ đề trên trình duyệt.

---

## Slide 16. Triển khai và sự thật về dữ liệu mẫu

**Ý trên slide**
- Quy trình deploy từng bước: Cơ sở dữ liệu → API → web → PayOS
- Khóa 5 tài khoản TEST trước khi mở thật (có script mặc định chỉ xem trước)
- Dữ liệu mẫu của bản demo tự ẩn ở production
- Nội dung pháp luật chưa đối chiếu: nhãn CHỜ XÁC MINH (12 chỗ)

**Hình/demo:** ảnh trang có nhãn CHỜ XÁC MINH (chụp từ bản chạy).

**Lời thuyết trình:** Số liệu giáo viên, đánh giá và "98%" trên bản demo là mẫu, không có thật, và bản production tự ẩn chúng. Em không bịa số liệu: chỗ nào chưa có văn bản gốc, web gắn nhãn CHỜ XÁC MINH để trung tâm đối chiếu.

---

## Slide 17. Kết luận, hạn chế và hướng phát triển

**Ý trên slide**
- Đã làm: trọn quy trình tuyển sinh → học → thi thử → thanh toán → bàn giao
- Hạn chế: chưa deploy, chưa thử PayOS/SMTP/Turnstile thật, chưa có nhà cung cấp DAT
- Hướng phát triển: tích hợp DAT thật, điểm danh lý thuyết (70%), lưu biên nhận riêng (`payment_receipts`), chuyển lớp
- Xin cảm ơn quý thầy cô, xin nhận câu hỏi

**Hình/demo:** bảng "Đã làm / Đang mở rộng".

**Lời thuyết trình:** Tóm lại, hệ thống đã đủ để vận hành thử nội bộ. Các mục mở rộng như điểm danh lý thuyết, biên nhận lưu riêng hay DAT thật đều cần trung tâm chốt nghiệp vụ trước, vì chúng đòi thêm bảng mới. Em xin cảm ơn và sẵn sàng trả lời câu hỏi.

---

## Câu hỏi hội đồng có thể hỏi (chuẩn bị sẵn)

- *Vì sao phân quyền ở backend?* Vì ẩn menu không ngăn gọi thẳng API; backend lọc theo bản ghi trong truy vấn và có test truy cập chéo ID.
- *Nếu PayOS gửi webhook hai lần?* Giao dịch đã `PAID` không ghi lại; mã đơn lạ hoặc sai số tiền thì không đổi trạng thái và được ghi audit.
- *Vì sao C1 chỉ có đề lặp câu?* 600 câu chia 35 không đều (BR21).
- *Dữ liệu DAT lấy từ đâu?* Chưa có nhà cung cấp; import file và nhập tay, giữ dữ liệu gốc.
- *Có bảo vệ CCCD thế nào?* Mã hóa AES-256-GCM, chỉ Admin xem đầy đủ và mỗi lần xem ghi nhật ký.
