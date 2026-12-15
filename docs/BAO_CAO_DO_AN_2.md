# BÁO CÁO ĐỒ ÁN 2

**Đề tài:** Xây dựng hệ thống website và quản lý đào tạo lái xe ô tô cho Trung tâm đào tạo lái xe ô tô Minh Huy (hạng B và C1)

**Trường Đại học Bạc Liêu**

Sinh viên thực hiện: **Võ Minh Trên**  ·  MSSV: **237480201028**  ·  Lớp: **17DCNPM**  ·  Ngành: **Công nghệ phần mềm**

Giảng viên hướng dẫn: [ĐIỀN TÊN GVHD]  ·  Năm 2026

> Bản nháp lập ngày 15/12/2026 từ mã nguồn và tài liệu của dự án. Mọi số liệu lấy từ kho mã và kết quả kiểm thử ngày 15/12/2026. Ảnh chụp màn hình nằm ở `docs/screenshots/`; sơ đồ đánh dấu `[CHÈN HÌNH: ...]` do người làm báo cáo vẽ. Nội dung pháp luật chưa đối chiếu văn bản gốc được ghi **CHỜ XÁC MINH**.

## Mục lục

1. Tổng quan đề tài
2. Phân tích và đặc tả yêu cầu
3. Thiết kế hệ thống
4. Cài đặt và kiểm thử
5. Kết luận và hướng phát triển

---

## Chương 1. Tổng quan đề tài

### 1.1 Bối cảnh

Trung tâm đào tạo lái xe ô tô Minh Huy (địa chỉ ghi trong dữ liệu thiết lập của hệ thống: 20B/8 Khóm 21, Phường Bạc Liêu, Tỉnh Cà Mau) tuyển sinh, dạy kèm và liên kết đào tạo với Trường lái xe. Theo quy tắc BR19, trung tâm **không tổ chức kỳ thi sát hạch chính thức**; hệ thống theo dõi tiến độ để học viên tự tin đi thi rồi bàn giao danh sách sang Trường. Trước đây việc tuyển sinh, thu học phí, xếp lịch tập lái và theo dõi tiến độ do con người ghi nhận rời rạc, dễ nhầm số liệu và khó cho học viên theo dõi.

### 1.2 Phạm vi

- Chỉ hạng **B** và **C1**. Không làm A1, A.
- Gói C1 chỉ có **số sàn** (BR23).
- Gồm: website công khai, tuyển sinh và ghi danh, cổng học viên, cổng giáo viên, quản trị, học phí và thanh toán PayOS, thi thử trên bộ 600 câu hỏi, theo dõi thực hành và dữ liệu giám sát thời gian, quãng đường (DAT), thông báo và nhắc nhở, báo cáo.
- Ngoài phạm vi: hạng A1 và A, cabin mô phỏng thành hệ thống riêng, quên mật khẩu tự động (BR25, Admin đặt lại), thi sát hạch chính thức.
- DAT nằm trong phạm vi nhưng **không giả định có API hay GPS**: dữ liệu vào bằng nhập tay có kiểm soát và import CSV/Excel, giữ nguyên dữ liệu gốc, ghi rõ nguồn. Nhà cung cấp DAT chưa chốt.

### 1.3 Mục tiêu

1. Số hóa quy trình từ đăng ký tư vấn đến bàn giao hồ sơ dự thi.
2. Mỗi người chỉ thấy đúng dữ liệu của mình (học viên: của chính mình; giáo viên: học viên được phân công).
3. Bảo vệ dữ liệu cá nhân (CCCD mã hóa, chỉ Admin xem đầy đủ).
4. Thu học phí trực tuyến qua PayOS, đối soát, nhắc đợt đóng.
5. Cho học viên ôn thi thử theo bộ đề, theo dõi lộ trình.

### 1.4 Đối tượng sử dụng

Khách (chưa đăng nhập), học viên, giáo viên, nhân viên tư vấn, kế toán, quản trị viên (chi tiết ở 2.1).

![Hình 1: Trang chủ website công khai](screenshots/pub-01-trang-chu.png)


---

## Chương 2. Phân tích và đặc tả yêu cầu

Nguồn: [SRS.md](SRS.md), [BUSINESS_RULES.md](BUSINESS_RULES.md), [Minh_Huy_File_Chot_Trien_Khai_v2.md](Minh_Huy_File_Chot_Trien_Khai_v2.md).

### 2.1 Năm vai trò người dùng

Hệ thống chỉ có năm vai trò, không thêm bớt, không có `STAFF`.

| Vai trò | Quyền chính |
| --- | --- |
| `ADMIN` | Toàn quyền: tài khoản, hồ sơ, lớp, học liệu, câu hỏi, lịch, DAT, học phí, nội dung web, báo cáo, nhật ký. Duy nhất xem CCCD đầy đủ (BR24) |
| `CONSULTANT` | Tiếp nhận, tư vấn, chuyển trạng thái hồ sơ; thấy CCCD che dạng `079200******`; không xem học phí |
| `ACCOUNTANT` | Học phí, đợt đóng, giao dịch, phí phát sinh, nhắc nợ; không xem CCCD và ngày sinh |
| `TEACHER` | Chỉ học viên đang được phân công: theo dõi lý thuyết, thi thử, DAT; xác nhận lịch, ghi nhận buổi thực hành; gửi yêu cầu điều chỉnh |
| `STUDENT` | Chỉ dữ liệu của chính mình: học, thi thử, lịch, tiến độ, học phí, thông báo |

Khách xem website, đăng ký, tra cứu hồ sơ bằng mã và số điện thoại, thi thử không lưu lịch sử.

### 2.2 Danh sách Use Case

Gom theo các nhóm chức năng trong SRS (mã chức năng theo V2 trong ngoặc).

| Nhóm | Use Case chính | Tác nhân |
| --- | --- | --- |
| Website công khai (PUB) | Xem khóa học, học phí, lịch khai giảng, tin tức, hỏi đáp; thi thử không lưu; tra cứu hồ sơ | Khách |
| Tuyển sinh (AD11, AD06) | Đăng ký khóa học có xác minh Turnstile; tư vấn; đổi trạng thái hồ sơ theo bảng chuyển; nhận hồ sơ; ghi danh, xếp lớp | Khách, CONSULTANT, ADMIN |
| Tài khoản (ST01, TE01, AD01, AD02) | Đăng nhập; Admin tạo tài khoản, đặt lại mật khẩu, khóa tài khoản; đổi mật khẩu | Mọi vai trò, ADMIN |
| Cổng học viên (ST) | Dashboard; xem khóa học; học bài, bấm "Đã học xong"; luyện câu hỏi, câu hay sai; thi thử và lộ trình theo bộ đề; lịch học (thực hành và lý thuyết); tiến độ DAT; đặt giờ sa hình tập thêm; nộp giấy tờ; xem học phí, thanh toán; thông báo | STUDENT |
| Cổng giáo viên (TE) | Xem học viên được giao; xác nhận lịch; ghi nhận buổi thực hành và nhận xét; gửi yêu cầu điều chỉnh DAT; xem lịch lý thuyết | TEACHER |
| Quản trị (AD) | Quản lý người dùng, lớp, đợt khai giảng, học liệu, câu hỏi, bộ đề, xe, lịch thực hành, lịch lý thuyết, DAT, học phí và đợt đóng, nội dung website, báo cáo, nhật ký | ADMIN |
| Thanh toán | Tạo link PayOS; webhook; ghi nhận tiền mặt; đối soát; công nợ; biên nhận | STUDENT, ACCOUNTANT, ADMIN |
| Thi thử | Đề ngẫu nhiên, đề theo bộ; chấm điểm; xem lại; điểm liệt | STUDENT, Khách |
| DAT | Import file, nhập tay, đối chiếu, xác minh, điều chỉnh có nhật ký, tính tiến độ | ADMIN, TEACHER |
| Điều kiện dự thi (BR17) | Kiểm tra bốn điều kiện, danh sách bàn giao sang Trường | ADMIN |
| Nhắc nhở (BR18) | Nhắc lịch thực hành trong 24 giờ; nhắc học phí đợt 2 trước 10 ngày và 3 ngày | Hệ thống |

[CHÈN HÌNH: sơ đồ Use Case tổng quát (vẽ từ bảng trên bằng công cụ vẽ do người làm báo cáo chọn)]

### 2.3 Quy tắc nghiệp vụ BR01–BR28

| Mã | Quy tắc (tóm tắt) |
| --- | --- |
| BR01 | Duyệt hồ sơ xong, Admin tự tạo tài khoản và mật khẩu ban đầu bàn giao cho học viên; không có luồng email mời đặt mật khẩu |
| BR02 | Phân công giáo viên theo từng học viên, có lưu lịch sử |
| BR03 | Admin tạo lịch thực hành; giáo viên xác nhận và ghi nhận buổi học |
| BR04 | Tiến độ lý thuyết = số bài hoàn thành / số bài được giao; mở bài không tính |
| BR05 | Thông báo trong hệ thống và email |
| BR06 | Học phí C1 18.500.000 đ, kèm 1 giờ chạy sa hình; đóng đủ một lần hoặc hai đợt 50% (9.250.000 đ/đợt) |
| BR07 | Tiến độ thực hành và DAT theo dõi riêng; DAT từ API, file Excel/CSV hoặc nhập tay, luôn ghi nguồn |
| BR08 | Mốc DAT theo hạng và loại xe, lưu thành cấu hình trong database (B tự động 710 km/12 giờ, B số sàn 810 km/20 giờ, C1 số sàn 825 km/24 giờ, theo seed) |
| BR09 | Học viên đăng nhập bằng Gmail và mật khẩu do Admin tạo |
| BR10 | Tám trạng thái hồ sơ tuyển sinh, tách khỏi trạng thái đào tạo |
| BR11 | Mỗi học viên một giáo viên phụ trách tại một thời điểm |
| BR12 | Cộng mọi phiên DAT đã xác minh, không tách đường trường và sân tập |
| BR13 | Đề ngẫu nhiên không chia số câu theo chương |
| BR14 | Học viên tự bấm "Đã học xong" |
| BR15 | Tiến độ thực hành ngoài DAT chỉ hiện số buổi, không tính phần trăm |
| BR16 | Giờ sa hình tập thêm 500.000 đ/giờ; học viên đặt, Admin duyệt, kế toán ghi nhận thu |
| BR17 | Điều kiện dự thi: lý thuyết (≥ 70% bài học và thi thử đạt), DAT đủ, điểm mô phỏng tại trung tâm ≥ 5.0, đóng đủ 100% học phí; thêm giáo viên xác nhận đủ tay lái |
| BR18 | Nhắc nhở tự động, mỗi nhắc gửi một lần cho mỗi người (`reminder_logs`) |
| BR19 | Trung tâm không tổ chức thi sát hạch chính thức; bàn giao danh sách sang Trường |
| BR20 | Cấu trúc đề thi thử theo quy định cũ: B 30 câu 20 phút đạt ≥ 27; C1 35 câu 22 phút đạt ≥ 32; mỗi đề đúng một câu điểm liệt |
| BR21 | Bộ 600 câu dùng chung B và C1; B 20 bộ đề, C1 18 bộ đề (đề lặp câu cho đủ 35); tiến độ luyện thi = làm đủ các bộ đề của hạng |
| BR22 | Kết quả thi chỉ hai nhãn: Đậu và Thi lại; thời hạn bảo lưu phần đã đạt **CHỜ XÁC MINH** |
| BR23 | Chỉ một gói C1 số sàn |
| BR24 | Chỉ ADMIN xem CCCD đầy đủ, mỗi lần xem ghi `audit_logs`; kiểm trùng CCCD bằng băm |
| BR25 | Không có quên mật khẩu tự động; Admin đặt lại |
| BR26 | Admin được sửa học phí, đợt đóng; hồ sơ đã đăng ký giữ giá đã chốt (`registrations.feeSchedule`) |
| BR27 | Duyệt hồ sơ thì cấp tài khoản ở trạng thái chờ kích hoạt; học viên chỉ đăng nhập, xem và đóng học phí. Học tập, thi thử, tài liệu, đặt giờ tập, DAT bị khóa (API trả 403 mã `ACCOUNT_PENDING_ACTIVATION`) cho tới khi tổng tiền đã thu >= Đợt 1. Trạng thái tính từ các giao dịch đã thanh toán, không lưu cột riêng |
| BR28 | Đợt 1 đóng qua PayOS hoặc Kế toán/Admin ghi nhận thu tại quầy (tiền mặt hoặc chuyển khoản, đóng lẻ nhiều lần, có mã phiếu, ngày thu, ghi chú). Đủ Đợt 1 thì tự kích hoạt. Hủy phiếu bắt buộc lý do, giữ dòng; mọi thao tác ghi nhật ký kiểm toán |

Một số nội dung pháp luật (xe được lái từng hạng, thời hạn giấy phép, cấu trúc đề mới từ 01/03/2027, bỏ thi mô phỏng khi sát hạch) hiện web gắn nhãn **CHỜ XÁC MINH**; danh sách 12 chỗ ở [DANH_SACH_CHO_XAC_MINH.md](DANH_SACH_CHO_XAC_MINH.md).

### 2.4 Yêu cầu phi chức năng

- **Bảo mật:** CCCD mã hóa AES-256-GCM, tìm trùng bằng HMAC-SHA256; cookie phiên HttpOnly, SameSite=Lax, Secure ở production; mật khẩu băm bcrypt; khóa PayOS chỉ ở API; không ghi CCCD, ngày sinh, mật khẩu vào nhật ký; `audit_logs`, `dat_raw_records`, `dat_adjustment_logs` chỉ ghi thêm (trigger chặn sửa, xóa).
- **Toàn vẹn dữ liệu:** transaction cho đăng ký, đổi trạng thái, xếp lớp, thanh toán, sửa học phí; ràng buộc database chặn trùng giờ giáo viên, xe, học viên và ghi trùng DAT đã xác minh.
- **Hiệu năng:** web nhớ dữ liệu công khai 60 giây; ảnh AVIF/WebP. Đo trên máy phát triển (không phải máy chủ thật): trang công khai trả nội dung khoảng 0,01 giây, LCP trang chủ khoảng 0,18 giây.
- **Giao diện:** tiếng Việt, dùng được từ 390 px đến 1440 px; hiệu ứng chỉ bằng CSS và tắt khi máy bật giảm chuyển động.
- **Chất lượng:** lệnh build, lint, unit test, e2e API, e2e trình duyệt chạy ở thư mục gốc.
- **Triển khai:** Vercel (web), Render hoặc Railway (API, Docker), PostgreSQL; chưa triển khai thật.

### 2.5 Phân quyền ở backend theo từng bản ghi

Phân quyền kiểm tra ở backend, không chỉ ẩn menu ở web.

- Guard bật toàn cục; route công khai đánh dấu `@Public()`; vai trò khai bằng decorator `@VaiTro(...)`.
- Mỗi yêu cầu đọc lại tài khoản: bị khóa hoặc đã đổi mật khẩu thì 401.
- Quyền theo bản ghi lọc **ngay trong truy vấn**: học viên theo ghi danh của chính mình; giáo viên theo phân công còn hiệu lực.
- Có bộ test truy cập chéo ID ([idor.e2e-spec.ts](../apps/api/test/idor.e2e-spec.ts)): học viên gọi dữ liệu của học viên khác nhận 403/404; giáo viên không thấy học viên ngoài phân công; CONSULTANT, TEACHER không vào học phí.

---

## Chương 3. Thiết kế hệ thống

### 3.1 Kiến trúc tổng thể

```
Trình duyệt → Next.js (Vercel) → rewrite /api/* → NestJS (Render/Railway, Docker) → PostgreSQL
                                                    ↑ webhook PayOS      ↑ import / nhập DAT
```

Monorepo npm workspaces:

| Thư mục | Nội dung |
| --- | --- |
| `apps/web` | Next.js App Router, TypeScript, Tailwind CSS |
| `apps/api` | NestJS (ESM), Prisma 6, PostgreSQL |
| `packages/shared` | Hằng số, kiểu dùng chung (mã hạng B, C1) |
| `docs` | Phạm vi, kế hoạch, kiến trúc, cơ sở dữ liệu |

Công nghệ: Next.js 16, React 19, NestJS 12, TypeScript, Tailwind CSS 4, Prisma 6 (không nâng major), JWT + Passport + bcrypt, PayOS (`@payos/node`), Jest, Supertest, Playwright. Trình duyệt chỉ gọi địa chỉ web; Next.js chuyển tiếp `/api/*` sang API nên cookie thuộc tên miền web.

### 3.2 Phân rã module (rút ra từ đồ thị mã nguồn)

Đồ thị tri thức dựng từ kho mã (công cụ Graphify) cho thấy các module backend `apps/api/src` như sau.

| Module | Vai trò chính (hàm/lớp tiêu biểu) |
| --- | --- |
| `xac-thuc` | Đăng nhập, JWT, cookie (`AuthController`, `JwtStrategy`) |
| `nguoi-dung` | Tạo tài khoản, khóa, đặt lại mật khẩu |
| `cong-khai`, `noi-dung` | API đọc cho website, quản trị nội dung (`CongKhaiController`, `boDau` tìm không dấu) |
| `tuyen-sinh`, `ghi-danh` | Đăng ký, tư vấn, chuyển trạng thái, ghi danh (`maHoaCccd`, `BaoVeTurnstile`, `trangThaiTiepTheo`) |
| `hoc-vien` | Cổng học viên, bài học, tiến độ (`HocVienController`, `HocVienBoSungController`) |
| `giao-vien` | Cổng giáo viên, phân công, yêu cầu điều chỉnh |
| `de-thi` | Thi thử, bộ đề, chấm điểm (`DeThiService`, `chonCauHoi`) |
| `thuc-hanh-lai-xe`, `xe` | Lịch thực hành, buổi học, xe |
| `lich-ly-thuyet` | Lịch học lý thuyết, chống trùng giờ |
| `dat` | Nhà cung cấp, import, phiên, tiến độ DAT (`BoChuyenDoiNguonDat`) |
| `thanh-toan` | Học phí, PayOS, webhook, đối soát (`ThanhToanController`, `QuanTriThanhToanController`) |
| `ky-thi` | Điều kiện dự thi (`kiemTraDieuKien`) |
| `thong-bao`, `nhac-nho` | Thông báo, nhắc nhở theo lịch (`NhacNhoService`) |
| `bao-cao` | Báo cáo và dashboard theo vai trò |
| `prisma` | `PrismaService` dùng chung |

Mỗi module gồm module, controller (chỉ HTTP), service (nghiệp vụ và truy vấn Prisma), DTO và test; không thêm lớp repository riêng.

[CHÈN HÌNH: sơ đồ phân rã module vẽ từ bảng trên; có thể dùng `graphify-out/graph.html` làm tham chiếu]

### 3.3 Thiết kế cơ sở dữ liệu

Theo `apps/api/prisma/schema.prisma`: **53 model, 28 enum**, 10 migration (migration cuối cho phép thu tại quầy nhiều lần cho một đợt). Nhóm bảng:

| Nhóm | Bảng chính |
| --- | --- |
| Danh mục và khóa học | `license_classes` (hạng B, C1), `courses`, `fee_installments`, `intakes` (đợt khai giảng, `capacity`, `status`), `dat_requirements` |
| Tuyển sinh | `registrations` (8 trạng thái, `feeSchedule`), `registration_logs`, `consultations` |
| Tài khoản | `users` (`role`, `isActive`: khóa thay vì xóa), `student_profiles`, `teacher_profiles` |
| Đào tạo | `classes`, `enrollments`, `teacher_assignments` (có lịch sử), `learning_modules` (`licenseClassCode` null = dùng chung B và C1), `lessons`, `learning_resources`, `student_lesson_progress` |
| Thi thử | `questions`, `question_license_classes`, `exam_configs`, `exam_papers`, `exam_paper_questions`, `exam_attempts`, `exam_attempt_answers` |
| Thực hành | `vehicles`, `practice_schedules`, `practice_sessions`, `practice_evaluations`, `theory_schedules`, `teacher_availabilities`, `extra_practice_bookings` |
| DAT | `dat_providers`, `dat_devices`, `dat_import_jobs`, `dat_raw_records`, `dat_sessions`, `dat_adjustment_logs`, `teacher_requests` |
| Tài chính | `payments` (`orderCode` duy nhất, `status`, `channel`, `webhookData`), `incidental_fees` |
| Thi sát hạch (do Trường tổ chức) | `exam_sessions`, `exam_registrations`, `student_documents` |
| Nội dung và vận hành | `posts`, `categories`, `faqs`, `settings`, `notifications`, `notification_recipients`, `reminder_logs`, `audit_logs` |

Điểm thiết kế đáng chú ý: khóa tài khoản thay vì xóa; hồ sơ giữ giá học phí đã chốt; nhật ký, dữ liệu gốc DAT chỉ ghi thêm; thứ tự chuyển trạng thái hồ sơ kiểm ở service; mốc DAT lưu ở database, không viết cứng.

[CHÈN HÌNH: sơ đồ ERD (tham chiếu [ERD.md](ERD.md))]

### 3.4 Luồng thanh toán PayOS

1. Học viên (hoặc kế toán) chọn đóng đủ hoặc đợt kế tiếp; **số tiền do server tính** từ `registrations.feeSchedule` hoặc `fee_installments`, số tiền client gửi bị bỏ qua.
2. API ghi `payments` ở trạng thái `PENDING` trước (mã đơn lấy từ sequence), rồi gọi PayOS tạo link; link hết hạn sau 15 phút, còn hạn thì dùng lại; PayOS lỗi thì `CANCELLED`.
3. Học viên thanh toán trên trang PayOS; trang kết quả chỉ **đọc database**, không tin tham số trả về.
4. PayOS gọi webhook `POST /api/payments/payos/webhook`: kiểm chữ ký bằng SDK (sai thì 400); mã đơn lạ hoặc sai số tiền thì trả 200, không đổi trạng thái và ghi audit; đúng thì ghi `PAID`, `paidAt`, mã giao dịch. Gửi lại cùng một đơn không ghi trùng.
5. Tiền mặt do kế toán ghi nhận trong transaction Serializable, chống ghi hai lần. Biên nhận `BN-<orderCode>` dựng từ giao dịch đã thanh toán.

Chưa thử với PayOS thật (cần kênh thanh toán thật và tên miền HTTPS).

[CHÈN HÌNH: sơ đồ tuần tự thanh toán PayOS]

### 3.5 Bảo mật: JWT cookie và Turnstile

- **JWT trong cookie HttpOnly**, SameSite=Lax, Secure ở production: mã JavaScript trên trang không đọc được token. Mật khẩu băm bcrypt; giới hạn số lần đăng nhập sai theo IP (cần `TRUST_PROXY` đúng khi đứng sau proxy). API production không khởi động nếu thiếu `JWT_SECRET`.
- **Cloudflare Turnstile** bảo vệ form đăng ký khóa học: thiếu khóa bí mật thì máy phát triển bỏ qua, **production đóng form**. Khóa công khai ở web, khóa bí mật ở API.
- **CCCD** mã hóa AES-256-GCM, tìm trùng bằng HMAC-SHA256; thiếu khóa thì API từ chối (503), không lưu dạng chữ. Form đăng ký có ô đồng ý xử lý dữ liệu cá nhân.
- Giới hạn tần suất cho API công khai (ví dụ thi thử khách 10 lượt/phút mỗi IP).

---

## Chương 4. Cài đặt và kiểm thử

### 4.1 Các phân hệ đã hoàn thiện

| Giai đoạn | Nội dung |
| --- | --- |
| Nền tảng | Monorepo, database tuyển sinh, giao diện công khai, đăng nhập và phân quyền 5 vai trò, nhật ký |
| Đào tạo và thi | Học liệu và tiến độ, ngân hàng 600 câu, thi thử, cổng giáo viên và phân công |
| Thực hành và DAT | Lịch, buổi học, xe, DAT (import, đối chiếu, điều chỉnh có nhật ký) |
| Tài chính | Học phí, PayOS, webhook, đối soát, công nợ |
| Quản trị và báo cáo | CMS, thông báo, báo cáo và dashboard theo vai trò, test truy cập chéo ID |
| Chặng 1 (10/12/2026) | Quản lý học liệu (chương, bài, tài liệu), lớp và đợt khai giảng, tìm tin, trang hướng dẫn hồ sơ |
| Chặng 2 (10/12/2026) | Nạp bộ 600 câu vào PostgreSQL (60 câu điểm liệt, 318 câu có ảnh), dựng bộ đề B và C1, dọn gói C1 tự động (BR23) |
| Chặng 3 (10/12/2026) | Sửa học phí và đợt đóng, hồ sơ cũ giữ giá (BR26) |
| Chặng 4 (11/12/2026) | Lịch học lý thuyết (`theory_schedules`), chống trùng giờ giáo viên, lớp, phòng, lịch tập lái |
| Giao diện mới (13/12/2026) | Bố cục theo web mẫu (chỉ tham khảo bố cục), màu xanh `#0279b8`, trang chi tiết khóa học, `/thi-thu`, trang làm bài, lộ trình bộ đề, tối ưu tốc độ, hiệu ứng chuyển động |
| Dọn tồn đọng (15/12/2026) | Tìm tin không dấu, lint API 0 cảnh báo, SRS, danh sách CHỜ XÁC MINH |

Dữ liệu thi thử: **600 câu hỏi** dùng chung cho hai hạng, **20 bộ đề hạng B** (mỗi đề 30 câu), **18 bộ đề hạng C1** (mỗi đề 35 câu, đề lặp câu vì 600 không chia hết cho 35), mỗi đề đúng một câu điểm liệt.

![Hình 2: Form đăng ký khóa học](screenshots/pub-02-form-dang-ky.png)

![Hình 3: Trang quản trị hồ sơ tuyển sinh với bảng chuyển trạng thái](screenshots/admin-01-ho-so-tuyen-sinh.png)

![Hình 4: Dashboard học viên](screenshots/hv-01-dashboard.png)

![Hình 5: Học lý thuyết của học viên](screenshots/hv-05-hoc-ly-thuyet.png)

![Hình 6: Phòng thi thử](screenshots/hv-03-phong-thi-cau-hoi-hinh-anh.png)

![Hình 7: Màn hình kết quả thi thử](screenshots/hv-04-ket-qua-thi-thu.png)

![Hình 8: Lộ trình thi theo bộ đề của học viên](screenshots/hv-02-lo-trinh-bo-de.png)

![Hình 9: Dashboard giáo viên](screenshots/gv-01-dashboard.png)

![Hình 10: Danh sách học viên được phân công](screenshots/gv-02-danh-sach-hoc-vien.png)

![Hình 11: Lịch học của học viên](screenshots/hv-06-lich-hoc.png)

![Hình 12: Theo dõi thực hành của học viên](screenshots/hv-07-thuc-hanh.png)

![Hình 13: Lịch dạy của giáo viên](screenshots/gv-03-lich-day.png)

![Hình 14: Quản lý DAT của giáo viên](screenshots/gv-04-quan-ly-dat.png)

![Hình 15: Import dữ liệu DAT của Admin](screenshots/admin-02-dat-imports.png)

![Hình 16: Học phí của học viên](screenshots/hv-08-hoc-phi.png)

![Hình 17: Dashboard báo cáo của Admin](screenshots/admin-03-bao-cao-dashboard.png)


### 4.2 Kết quả kiểm thử thực tế (15/12/2026, nhánh `feat/don-dep-va-sua-loi-ton-dong`)

| Hạng mục | Lệnh | Kết quả |
| --- | --- | --- |
| Build | `npm run build` | Đạt (web và API) |
| Lint | `npm run lint` | 0 lỗi, 0 cảnh báo (API dùng oxlint type-aware, web dùng ESLint) |
| Unit test | `npm test` | 31/31 đạt, 7 bộ |
| E2E API | `npm run test:e2e -w api` | 349/349 đạt, 12 bộ (Supertest, Prisma giả) |
| E2E trình duyệt | `npm run test:e2e -w web` | 26/26 đạt (Playwright, Chromium, dùng database thật, có ghi thêm `audit_logs`) |
| Build production riêng | `next build` với `NODE_ENV=production`; `nest build` môi trường rỗng | Đạt, không cần biến môi trường lúc build |

Các bộ test API e2e: `admissions`, `app`, `auth`, `dat`, `exams`, `idor`, `notifications`, `payments`, `practice`, `public`, `student-teacher`, `theory`. Test web: `admissions`, `auth`, `smoke`. Kịch bản lộ trình bộ đề ([lo-trinh-bo-de.spec.ts](../apps/web/e2e/lo-trinh-bo-de.spec.ts)) đã soạn nhưng **mặc định bỏ qua** vì cần xếp học viên TEST vào lớp (ghi dữ liệu lên database); chưa chạy.

**Chưa kiểm tra:** webhook PayOS thật, SMTP thật, Turnstile thật, hiệu năng trên máy chủ thật, chạy `db:setup` trên database trống, ràng buộc trùng giờ bằng dữ liệu thật, giao diện lộ trình bộ đề trên trình duyệt.

### 4.3 Dữ liệu mẫu và trung thực số liệu

Bản demo hiển thị số liệu, giáo viên, đánh giá **mẫu** ở `apps/web/src/lib/demo.ts` (không có thật). Bản production tự ẩn trừ khi đặt `NEXT_PUBLIC_DEMO=1`. Dữ liệu seed ghi rõ là TEST (5 tài khoản, 30 câu `[TEST]` được tắt khi nạp 600 câu thật). Ảnh minh họa lấy từ nguồn miễn phí, không phải ảnh thật của trung tâm.

---

## Chương 5. Kết luận và hướng phát triển

### 5.1 Kết quả đạt được

Hệ thống phục vụ trọn quy trình từ đăng ký tư vấn đến bàn giao hồ sơ dự thi cho hạng B và C1, với 5 vai trò, phân quyền kiểm tra ở backend theo từng bản ghi và có test truy cập chéo ID, thanh toán PayOS có chống ghi trùng, bộ 600 câu với 20 đề B và 18 đề C1, và kiểm thử tự động đạt toàn bộ ở thời điểm 15/12/2026.

### 5.2 Hạn chế

- Chưa triển khai và chưa thử với PayOS, SMTP, Turnstile thật.
- Dữ liệu DAT chưa có nhà cung cấp thật; vận hành bằng import file và nhập tay.
- Một số nội dung pháp luật còn **CHỜ XÁC MINH**.
- Chưa có chức năng chuyển học viên sang lớp khác.

### 5.3 Hướng phát triển (đang mở rộng, cần quyết định)

Chi tiết phương án ở [BANG_CHOT_NGHIEP_VU.md](BANG_CHOT_NGHIEP_VU.md).

1. **DAT:** tích hợp nhà cung cấp thật khi chốt (thêm bộ chuyển đổi, giữ dữ liệu gốc).
2. **Điểm danh lý thuyết:** bảng điểm danh theo buổi và điều kiện dự ≥ 70% (ngưỡng **CHỜ XÁC MINH**); cần thêm bảng mới.
3. **`payment_receipts`:** lưu biên nhận riêng, số liên tục, hủy biên nhận; cần thêm bảng mới.
4. Quyền xem trạng thái học phí của nhân viên tư vấn (chỉ cờ trạng thái).
5. Tách chương theo hạng B/C1 trên giao diện (schema đã đủ).
6. Chặn đăng ký khi đợt đủ sĩ số; chuyển lớp; tìm tin quy mô lớn bằng `unaccent`.

---

## Tài liệu tham khảo

- `docs/Minh_Huy_File_Chot_Trien_Khai_v2.md`, `docs/BUSINESS_RULES.md`, `docs/SRS.md`, `docs/DATABASE.md`, `docs/ARCHITECTURE.md`, `docs/PROGRESS.md`, `docs/DEPLOY_CHECKLIST.md`, `apps/api/prisma/schema.prisma`.
- Tài liệu của Next.js, NestJS, Prisma, PayOS, Cloudflare Turnstile: **[ĐIỀN đường dẫn và ngày truy cập]**.
