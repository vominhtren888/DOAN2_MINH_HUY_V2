# Thiết kế slide bảo vệ Đồ án 2 (17 slide)

Đề tài: Hệ thống website và quản lý đào tạo lái xe ô tô Minh Huy (hạng B và C1). Thời lượng gợi ý: 15 đến 18 phút thuyết trình, 1 phút mỗi slide. Đồng bộ với [BAO_CAO_DO_AN_2.md](BAO_CAO_DO_AN_2.md) (kiến trúc Next.js + Supabase). Số liệu lấy từ lượt kiểm thử cục bộ (pgTAP 18/12/2026; Playwright, lint, build 16/12/2026); ảnh đánh dấu `[CHÈN ẢNH THỰC TẾ: ...]` do người trình bày chụp từ bản chạy với dữ liệu `[TEST]` (không dùng ảnh bịa). Chỗ ghi **CHỜ XÁC MINH** phải nói rõ là chưa đối chiếu văn bản gốc.

---

## Slide 1. Trang bìa

**Ý trên slide**
- Tên đề tài, tên sinh viên, MSSV, lớp
- Giảng viên hướng dẫn
- Đồ án 2, ngành Công nghệ phần mềm, 2026

**Hình/demo:** logo (nếu có logo thật; nếu chưa thì để trống, không dùng logo vẽ tạm). [CHÈN ẢNH THỰC TẾ: trang chủ `/`]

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
- Quyền kiểm ở database bằng RLS, từng dòng
- CCCD đầy đủ chỉ Admin xem, mỗi lần xem ghi nhật ký

**Hình/demo:** bảng vai trò – quyền chính (báo cáo mục 3.6).

**Lời thuyết trình:** Hệ thống có đúng năm vai trò. Phân quyền kiểm ngay ở cơ sở dữ liệu theo từng bản ghi, không chỉ ẩn menu. Ví dụ tư vấn viên chỉ thấy CCCD dạng che, kế toán không thấy CCCD, giáo viên không thấy học viên ngoài phân công.

---

## Slide 5. Chức năng chính (Use Case)

**Ý trên slide**
- Website công khai: khóa học, học phí, lịch khai giảng, tin tức, thi thử
- Tuyển sinh: đăng ký, tư vấn, 8 trạng thái hồ sơ
- Cổng học viên, cổng giáo viên, quản trị
- Học phí, PayOS, DAT, nhắc nhở, báo cáo

**Hình/demo:** sơ đồ Use Case tổng quát (báo cáo mục 2.2, kết xuất từ Mermaid).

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
- Next.js 16 App Router (web và `/api/*`)
- Supabase: PostgreSQL + RLS, Auth, Edge Functions, Realtime, pg_cron, Vault
- Ngoài: PayOS, Turnstile, Resend
- Triển khai: Vercel + Supabase Singapore (web chưa triển khai)

**Hình/demo:** sơ đồ kiến trúc tổng thể (báo cáo mục 3.2, kết xuất từ Mermaid).

**Lời thuyết trình:** Em không vận hành máy chủ API riêng. Trình duyệt chỉ nói chuyện với Next.js; Next.js gọi Supabase bằng phiên của chính người dùng nên database tự quyết người đó thấy gì. Việc cần khóa bí mật, như thanh toán hay gửi email, nằm ở Edge Function.

---

## Slide 8. Lớp truy cập dữ liệu và Edge Functions

**Ý trên slide**
- Một bảng ánh xạ `routes.ts`: 188/191 endpoint cũ
- 3 endpoint còn lại: webhook PayOS, 2 bước nhập DAT
- 8 Edge Functions: tuyển sinh, tài khoản, xem CCCD, 3 hàm PayOS, nhắc nhở, email
- Giữ nguyên giao diện, chỉ thay lớp dữ liệu

**Hình/demo:** sơ đồ phân rã thành phần (báo cáo mục 3.3). [CHÈN ẢNH THỰC TẾ: Supabase Dashboard, trang Edge Functions có 8 hàm, che mã dự án]

**Lời thuyết trình:** Đường dẫn API cũ được giữ nguyên nên các trang không phải viết lại. Mỗi đường dẫn ánh xạ sang một hàm trong database, một truy vấn bảng hoặc một Edge Function. Em đã đối chiếu kết quả JSON với hệ thống cũ và vá các chỗ lệch.

---

## Slide 9. Thiết kế cơ sở dữ liệu

**Ý trên slide**
- 54 bảng, 28 enum, 27 migration; 100% bảng bật RLS
- Nhóm: tuyển sinh, đào tạo, thi thử, thực hành, DAT, tài chính, nội dung
- Khóa tài khoản thay vì xóa; nhật ký chỉ ghi thêm
- Ràng buộc chặn trùng giờ ngay trong database
- Mốc DAT lưu trong database, không viết cứng

**Hình/demo:** ERD nhóm cốt lõi (báo cáo mục 3.4): users, registrations, enrollments, payments.

**Lời thuyết trình:** Lược đồ có 54 bảng, gồm 53 bảng nghiệp vụ và một bảng khóa hệ thống. Ba quyết định chính: tài khoản chỉ khóa chứ không xóa; nhật ký và dữ liệu gốc DAT chỉ cho thêm, có trigger chặn sửa xóa; mọi thay đổi lược đồ đều là migration mới.

---

## Slide 10. Tuyển sinh và 8 trạng thái hồ sơ

**Ý trên slide**
- Form đăng ký: Turnstile + đồng ý xử lý dữ liệu
- Edge Function `public-admissions` kiểm và lưu
- CCCD mã hóa AES-256-GCM; kiểm trùng bằng băm
- Bảng chuyển trạng thái theo vai trò
- Tra cứu bằng mã và số điện thoại

**Hình/demo:** [CHÈN ẢNH THỰC TẾ: form `/dang-ky` có Turnstile] và [CHÈN ẢNH THỰC TẾ: `/admin/registrations`]. Demo ngắn: đăng ký → đổi trạng thái.

**Lời thuyết trình:** Khách điền form, qua Turnstile chống tự động hóa. CCCD được mã hóa ở server, không lưu dạng chữ. Hồ sơ đi qua tám trạng thái; một số bước chuyển chỉ Admin được làm.

---

## Slide 11. Học viên: học và thi thử

**Ý trên slide**
- Bài học, tiến độ (học viên tự bấm "Đã học xong")
- Bộ 600 câu, 60 câu điểm liệt, 318 câu có ảnh
- B: 20 bộ đề × 30 câu; C1: 18 bộ đề × 35 câu
- Lộ trình theo bộ đề, câu hay sai, lịch sử
- Khách thi thử được, không lưu lịch sử
- Tra cứu câu hỏi, top 50 câu hay sai, biển báo, mẹo ghi nhớ

**Hình/demo:** [CHÈN ẢNH THỰC TẾ: phòng thi thử đang hiện câu hỏi có hình] · [CHÈN ẢNH THỰC TẾ: màn hình kết quả] · [CHÈN ẢNH THỰC TẾ: lộ trình theo bộ đề]

**Lời thuyết trình:** Bộ 600 câu dùng chung cho hai hạng. Hạng B có 20 bộ đề cố định, hạng C1 có 18 bộ đề; vì 600 không chia hết cho 35 nên các đề C1 lặp câu cho đủ 35. Mỗi đề có đúng một câu điểm liệt. Học viên xem lộ trình làm đủ các bộ đề, ôn các câu hay làm sai.

---

## Slide 12. Thực hành, lịch và DAT

**Ý trên slide**
- Lịch thực hành: Admin tạo, giáo viên xác nhận và ghi nhận
- Lịch lý thuyết, chống trùng giờ giáo viên, lớp, phòng, lịch tập lái
- DAT: import CSV/Excel, nhập tay, xác minh, điều chỉnh có nhật ký
- Cộng mọi phiên đã xác minh (BR12); ghi rõ nguồn

**Hình/demo:** [CHÈN ẢNH THỰC TẾ: `/student/schedule`] và [CHÈN ẢNH THỰC TẾ: `/admin/dat/imports` bước xem trước].

**Lời thuyết trình:** Hệ thống chặn xếp trùng giờ ở tầng cơ sở dữ liệu chứ không chỉ ở giao diện. DAT chưa có nhà cung cấp thật, nên em giữ nguyên dữ liệu gốc, cho phép điều chỉnh nhưng luôn ghi lại ai sửa, sửa gì, nguồn nào.

---

## Slide 13. Học phí và thanh toán PayOS

**Ý trên slide**
- Server tính số tiền, ghi PENDING rồi mới tạo link (15 phút)
- Webhook kiểm chữ ký; `payos-sync` đối soát khi webhook chưa tới
- Một hàm ghi nhận duy nhất, không ghi trùng
- Thiếu tiền, mã lạ, trả muộn: không tự cộng
- Demo Đợt 1 = 2.000đ → tự mở khóa học tập (BR27)
- Thu quầy đóng lẻ nhiều lần (BR28)

**Hình/demo:** sơ đồ tuần tự (báo cáo mục 3.5). [CHÈN ẢNH THỰC TẾ: `/student/payments` của học viên chờ kích hoạt, Đợt 1 = 2.000đ] · [CHÈN ẢNH THỰC TẾ: trang sau khi mở khóa]. Chỉ demo thanh toán thật nếu đã thử trước buổi bảo vệ.

**Lời thuyết trình:** Server luôn tự tính số tiền, trang kết quả không tin tham số trên địa chỉ, và webhook chỉ được tin khi chữ ký hợp lệ. Đóng đủ Đợt 1 thì học tập tự mở, vì trạng thái được tính từ giao dịch. Phần ghi nhận đã có test, em chưa chạy với kênh PayOS thật.

---

## Slide 14. Bảo mật và bảo vệ dữ liệu cá nhân

**Ý trên slide**
- RLS trên cả 54 bảng; RPC tự kiểm vai trò
- Supabase Auth; khóa tài khoản có hiệu lực ngay
- Turnstile: đăng nhập, đổi mật khẩu, đăng ký, tư vấn
- CCCD AES-256-GCM; khóa bí mật chỉ ở server
- Còn phải làm: rà hết hàm `SECURITY DEFINER`, cookie chưa HttpOnly

**Hình/demo:** bảng "ai thấy gì". [CHÈN ẢNH THỰC TẾ: `/login` có Turnstile] · [CHÈN ẢNH THỰC TẾ: Supabase Dashboard cho thấy RLS đã bật]

**Lời thuyết trình:** Lớp bảo vệ chính là RLS: kể cả gọi thẳng API của database thì vẫn chỉ thấy dòng được phép. Em cũng nêu điểm còn tồn: cookie phiên của thư viện Supabase mặc định không phải HttpOnly, và các hàm chạy quyền cao mà người đăng nhập gọi được cần rà hết trước khi mở thật; lỗi về view công khai do công cụ của Supabase báo thì em đã sửa.

---

## Slide 15. Kiểm thử và kết quả

**Ý trên slide**
- pgTAP (database, truy cập chéo ID): 250/250
- Playwright (trình duyệt): 44/44
- Lint và build: đạt
- Chạy cục bộ: pgTAP 18/12, còn lại 16/12/2026

**Hình/demo:** [CHÈN ẢNH THỰC TẾ: terminal `npx supabase test db`] · [CHÈN ẢNH THỰC TẾ: terminal Playwright 44 passed]

**Lời thuyết trình:** pgTAP kiểm trực tiếp trên database: học viên, giáo viên, nhân viên không đọc ghi được dữ liệu ngoài quyền. Playwright kiểm trên trình duyệt. Phần chưa kiểm em nêu luôn: PayOS thật, email thật, Turnstile khóa thật và hiệu năng trên máy chủ thật.

---

## Slide 16. Triển khai và sự thật về dữ liệu mẫu

**Ý trên slide**
- Supabase Singapore: 27 migration, 8 Edge Function đã lên
- Còn lại: Secrets, Vault, hook, Turnstile, Vercel, webhook PayOS
- Khóa tài khoản `[TEST]` trước khi mở thật
- Gói Free chỉ để demo, không đưa dữ liệu học viên thật
- Nội dung pháp luật chưa đối chiếu: nhãn CHỜ XÁC MINH

**Hình/demo:** [CHÈN ẢNH THỰC TẾ: một trang công khai có nhãn CHỜ XÁC MINH]

**Lời thuyết trình:** Phần database và Edge Function đã ở đám mây, web thì chưa triển khai. Số liệu giáo viên, đánh giá trên bản demo là mẫu và bản production tự ẩn. Chỗ nào chưa có văn bản gốc, web gắn nhãn CHỜ XÁC MINH.

---

## Slide 17. Kết luận, hạn chế và hướng phát triển

**Ý trên slide**
- Đã làm: trọn quy trình tuyển sinh → học → thi thử → thanh toán → bàn giao
- Hạn chế: chưa deploy web, chưa thử PayOS/email/Turnstile thật, web chưa nghe Realtime, chưa có nhà cung cấp DAT
- Hướng phát triển: tích hợp DAT thật, điểm danh lý thuyết (70%), lưu biên nhận riêng (`payment_receipts`), chuyển lớp
- Xin cảm ơn quý thầy cô, xin nhận câu hỏi

**Hình/demo:** bảng "Đã làm / Đang mở rộng".

**Lời thuyết trình:** Tóm lại, hệ thống đã đủ để vận hành thử nội bộ. Các mục mở rộng như điểm danh lý thuyết, biên nhận lưu riêng hay DAT thật đều cần trung tâm chốt nghiệp vụ trước, vì chúng đòi thêm bảng mới. Em xin cảm ơn và sẵn sàng trả lời câu hỏi.

---

## Câu hỏi hội đồng có thể hỏi (chuẩn bị sẵn)

- *Vì sao bỏ NestJS, chuyển sang Supabase?* Bớt một máy chủ phải vận hành, phân quyền nằm sát dữ liệu, có sẵn Auth và lịch chạy nền. Đổi lại nghiệp vụ nằm trong SQL nên em viết test pgTAP.
- *Khóa `anon` lộ ở trình duyệt có sao không?* Khóa này công khai theo thiết kế; dữ liệu được RLS và kiểm vai trò trong RPC bảo vệ. `service_role` chỉ ở server.
- *Vì sao phân quyền ở database?* Ẩn menu không ngăn gọi thẳng API; RLS lọc từng dòng và có test truy cập chéo ID.
- *Realtime dùng ở đâu?* Database đã bật publication cho giao dịch và thông báo, nhưng web chưa đăng ký nghe; trạng thái thanh toán hiện dựa vào đối soát định kỳ.
- *Nếu PayOS gửi webhook hai lần?* Giao dịch đã `PAID` không ghi lại; mã đơn lạ hoặc thiếu tiền thì không đổi trạng thái và được ghi audit.
- *Vì sao C1 chỉ có đề lặp câu?* 600 câu chia 35 không đều (BR21).
- *Dữ liệu DAT lấy từ đâu?* Chưa có nhà cung cấp; import file và nhập tay, giữ dữ liệu gốc.
- *Có bảo vệ CCCD thế nào?* Mã hóa AES-256-GCM, chỉ Admin xem đầy đủ và mỗi lần xem ghi nhật ký.
