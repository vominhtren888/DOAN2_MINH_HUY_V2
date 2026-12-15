# Đặc tả yêu cầu phần mềm (SRS)

**Đề tài:** Hệ thống website và quản lý đào tạo lái xe ô tô Minh Huy
**Phiên bản tài liệu:** 1.0, lập ngày 15/12/2026, trên nhánh `feat/don-dep-va-sua-loi-ton-dong`

Tài liệu tổng hợp từ [CLAUDE.md](../CLAUDE.md), [BUSINESS_RULES.md](BUSINESS_RULES.md) (BR01 đến BR26), [PROGRESS.md](PROGRESS.md), [DATABASE.md](DATABASE.md), [schema.prisma](../apps/api/prisma/schema.prisma) và [V2](Minh_Huy_File_Chot_Trien_Khai_v2.md). Mục nào BUSINESS_RULES khác V2 thì theo BUSINESS_RULES. Chỗ chưa chốt ghi **CHỜ XÁC MINH** hoặc **Chưa chốt**; không bổ sung tính năng chưa làm.

## 1. Giới thiệu

### 1.1 Mục đích

Xác định yêu cầu của hệ thống để làm căn cứ thiết kế, kiểm thử và nghiệm thu đồ án. Người đọc: giảng viên hướng dẫn, người phát triển, người vận hành trung tâm.

### 1.2 Phạm vi

Hệ thống gồm hai phần:

1. **Website công khai** giới thiệu trung tâm, khóa học, học phí, lịch khai giảng; nhận đăng ký tư vấn, đăng ký khóa học; tra cứu hồ sơ; thi thử cho khách.
2. **Hệ thống quản lý đào tạo** cho nhân viên, giáo viên và học viên: tuyển sinh, ghi danh, học lý thuyết, thi thử, lịch thực hành, dữ liệu DAT, học phí và thanh toán trực tuyến, kỳ thi, thông báo, báo cáo.

**Trong phạm vi:** chỉ đào tạo lái xe ô tô hạng **B** và **C1**. Năm vai trò: `ADMIN`, `CONSULTANT`, `ACCOUNTANT`, `TEACHER`, `STUDENT`.

**Ngoài phạm vi (đã chốt):**

- Hạng A1, A và đào tạo xe máy.
- Quên mật khẩu tự phục vụ (BR25): Admin đặt lại mật khẩu.
- Tổ chức kỳ thi sát hạch chính thức (BR19): trung tâm tuyển sinh, dạy kèm và liên kết với Trường lái xe, chỉ ghi nhận lịch thi do Trường thông báo.
- Đăng nhập bằng Google hoặc số điện thoại (BR09).
- Hệ thống cabin riêng; không giả định có API hay GPS của DAT.
- Giao diện đa ngôn ngữ, ứng dụng di động riêng (web chạy được trên điện thoại).

### 1.3 Thuật ngữ

| Thuật ngữ | Nghĩa |
| --- | --- |
| DAT | Dữ liệu giám sát thời gian, quãng đường tập lái (km, giờ đường trường, giờ ban đêm) |
| Hồ sơ (registration) | Bản đăng ký khóa học của một khách; có 8 trạng thái tuyển sinh |
| Ghi danh (enrollment) | Học viên được xếp vào lớp sau khi hồ sơ được duyệt; có trạng thái đào tạo riêng |
| Điểm liệt | Câu hỏi sai là không đạt dù đúng các câu còn lại |
| PayOS | Cổng thanh toán trực tuyến, khóa chỉ nằm ở máy chủ API |
| Trường | Trường lái xe liên kết, nơi tổ chức sát hạch chính thức |

### 1.4 Tài liệu tham chiếu

[V2](Minh_Huy_File_Chot_Trien_Khai_v2.md) (nghiệp vụ chuẩn), [BUSINESS_RULES.md](BUSINESS_RULES.md), [KE-HOACH.md](KE-HOACH.md), [ARCHITECTURE.md](ARCHITECTURE.md), [DATABASE.md](DATABASE.md), [ERD.md](ERD.md), [DEPLOY_CHECKLIST.md](DEPLOY_CHECKLIST.md), [USER_GUIDE.md](USER_GUIDE.md), [DANH_SACH_CHO_XAC_MINH.md](DANH_SACH_CHO_XAC_MINH.md).

## 2. Mô tả tổng quan

### 2.1 Kiến trúc và công nghệ

| Thành phần | Công nghệ |
| --- | --- |
| Web (`apps/web`, cổng 3000) | Next.js App Router, TypeScript, Tailwind CSS |
| API (`apps/api`, cổng 3001) | NestJS (ESM), TypeScript, Prisma 6 |
| Cơ sở dữ liệu | PostgreSQL trên Neon: 53 bảng, 28 enum, 9 migration |
| Dùng chung (`packages/shared`) | Hằng số và kiểu, không phụ thuộc framework |
| Xác thực | JWT trong cookie HttpOnly, Passport, bcrypt |
| Thanh toán | PayOS (`@payos/node`) |
| Kiểm thử | Jest, Supertest, Playwright |
| Triển khai dự kiến | Vercel (web), Render hoặc Railway (API, Docker), Neon |

Trình duyệt gọi web; web chuyển tiếp `/api/*` sang API để cookie thuộc tên miền web.

### 2.2 Người dùng và quyền

| Vai trò | Quyền chính |
| --- | --- |
| `ADMIN` | Toàn quyền: tài khoản, hồ sơ, lớp, học liệu, câu hỏi, lịch, DAT, học phí, nội dung web, báo cáo, nhật ký. Duy nhất xem CCCD đầy đủ (BR24) |
| `CONSULTANT` | Tiếp nhận, tư vấn, chuyển trạng thái hồ sơ tuyển sinh theo bảng chuyển; thấy CCCD che dạng `079200******`; không xem học phí |
| `ACCOUNTANT` | Học phí, đợt đóng, giao dịch, phí phát sinh, nhắc nợ; không xem CCCD và ngày sinh |
| `TEACHER` | Chỉ học viên đang được phân công: theo dõi lý thuyết, thi thử, DAT; xác nhận lịch và ghi nhận buổi thực hành; gửi yêu cầu điều chỉnh |
| `STUDENT` | Chỉ dữ liệu của chính mình: học, thi thử, lịch, tiến độ, học phí, thông báo |
| Khách (chưa đăng nhập) | Xem website, đăng ký, tra cứu hồ sơ bằng mã và số điện thoại, thi thử không lưu |

### 2.3 Ràng buộc và giả định

- Phân quyền kiểm tra ở backend theo từng bản ghi, có test truy cập chéo ID.
- Không đổi công nghệ hoặc phiên bản major; Prisma giữ 6. Mọi thay đổi schema có migration mới, không sửa migration đã commit.
- Node.js từ 24 trở lên.
- Nội dung pháp luật chưa đối chiếu văn bản gốc phải ghi **CHỜ XÁC MINH** ([DANH_SACH_CHO_XAC_MINH.md](DANH_SACH_CHO_XAC_MINH.md)).
- Số liệu, ảnh, đánh giá không có thật thì ẩn. Ngoại lệ do người dùng chốt: dữ liệu mẫu cho bản demo ở `apps/web/src/lib/demo.ts` (giáo viên, đánh giá, "98%", "10 năm"), tự ẩn ở production trừ khi đặt `NEXT_PUBLIC_DEMO=1`. Ảnh dùng ảnh Pexels miễn phí, nguồn ở [ANH_MINH_HOA.md](ANH_MINH_HOA.md). Logo là bản vẽ tạm.
- Giờ nghiệp vụ theo múi Asia/Ho_Chi_Minh.

## 3. Yêu cầu chức năng

Trạng thái theo [PROGRESS.md](PROGRESS.md) đến 13/12/2026: **Có** = đã làm và đã vào `main`; **Chưa** = chưa làm.

### 3.1 Website công khai (PUB)

| Mã | Chức năng | Trạng thái |
| --- | --- | --- |
| PUB01 | Khóa học hạng B, C1 và học phí (`/khoa-hoc/hang-b`, `/hang-c1`, `/hoc-phi`), số liệu đọc từ database | Có |
| PUB02 | Lịch khai giảng | Có |
| PUB03 | Đăng ký tư vấn | Có |
| PUB04 | Đăng ký khóa học (SĐT 10 số, CCCD 12 số, kiểm tra tuổi, chọn đợt còn mở, mã hồ sơ `MH` + 8 ký tự ngẫu nhiên, học phí chốt vào hồ sơ) | Có |
| PUB05 | Hướng dẫn hồ sơ (`/huong-dan-ho-so`); yêu cầu chi tiết từng giấy tờ: **CHỜ XÁC MINH** | Có |
| PUB06 | Tra cứu hồ sơ bằng mã + SĐT, chỉ trả mã, trạng thái, hạng, ngày gửi | Có |
| PUB07 | Tin tức, hỏi đáp, tìm tin (`/tin-tuc?q=`, tìm không dấu) | Có |
| PUB08 | Liên hệ: gọi, Zalo (dùng số hotline nếu chưa có Zalo riêng), bản đồ | Có |
| PUB09 | Quy định mới (`/quy-dinh-moi`), mốc DAT; nhiều mục **CHỜ XÁC MINH** | Có |
| PUB10 | Thi thử khách (`/thi-thu`, `/thi-thu/lam-bai`), không lưu lịch sử, giới hạn 10 lượt/phút mỗi IP | Có |

Yêu cầu kèm theo: ô đồng ý xử lý dữ liệu cá nhân bắt buộc ở mọi form (kiểm tra cả ở API); chống spam bằng Cloudflare Turnstile và giới hạn 5 lần/phút mỗi IP cho ba form công khai; email xác nhận đăng ký không chứa CCCD.

### 3.2 Tuyển sinh và ghi danh (AD11, AD06)

- Danh sách và chi tiết hồ sơ, lọc theo 8 trạng thái, ghi chú, lịch sử chuyển trạng thái, nguồn khách, lịch gọi lại (CONSULTANT, ADMIN).
- Tám trạng thái ([DATABASE.md](DATABASE.md) mục 11.2): `NEW`, `CONSULTED`, `DOCUMENTS_PENDING`, `DOCUMENTS_RECEIVED`, `APPROVED`, `ASSIGNED`, `REJECTED`, `CANCELLED`. Chỉ ADMIN duyệt hoặc từ chối.
- Hồ sơ `APPROVED`: ADMIN tạo tài khoản học viên bằng Gmail với mật khẩu ngẫu nhiên hiện một lần (BR01, BR09), rồi ghi danh vào lớp cùng hạng; chuyển sang `ASSIGNED` và tạo ghi danh trong một transaction.
- Quản lý khóa học, đợt khai giảng, lớp (tạo, sửa, xóa lớp chưa có học viên).
- Cảnh báo trùng CCCD bằng `nationalIdHash`, không lộ số (BR24). Mỗi lần ADMIN xem CCCD ghi `audit_logs`.
- Chưa có: chặn đăng ký khi đợt đủ sĩ số; chuyển học viên sang lớp khác (chưa có luồng nào đổi lớp sau ghi danh).

### 3.3 Tài khoản và xác thực (ST01, TE01, AD01, AD02)

- Đăng nhập, đăng xuất, đổi mật khẩu; Admin tạo, khóa, mở khóa, đặt lại mật khẩu. Khóa tài khoản và đổi mật khẩu có hiệu lực ngay.
- Học viên chỉ đăng nhập bằng Gmail và mật khẩu (BR09). Mật khẩu chỉ lưu dạng hash, Admin không xem lại được (BR01).
- Phiên 8 giờ; giới hạn 5 lần/phút mỗi email và 20 lần/phút mỗi IP.
- Không có quên mật khẩu tự phục vụ (BR25).

### 3.4 Cổng học viên (ST)

| Mã | Chức năng | Trạng thái |
| --- | --- | --- |
| ST02 | Dashboard: khóa, lớp, giáo viên, lịch gần nhất, tiến độ | Có |
| ST03 | Xem khóa học | Có |
| ST04, ST05 | Học lý thuyết theo chương, bài; tự bấm "Đã học xong" (BR14); tiến độ = bài hoàn thành / bài được giao (BR04) | Có |
| ST06 | Ôn câu hỏi theo chương, câu điểm liệt, câu hay sai | Có |
| ST07, ST08 | Thi thử có lưu lịch sử, lộ trình bộ đề (BR21), kết quả, đáp án và giải thích sau khi nộp | Có (lộ trình bộ đề chưa kiểm trên trình duyệt) |
| ST09 | Lịch học lý thuyết và thực hành | Có |
| ST10 | Theo dõi thực hành: số buổi đã ghi nhận, nhận xét, kỹ năng; không tính phần trăm (BR15) | Có |
| ST11 | Theo dõi DAT theo 3 chỉ số (km, giờ đường trường, đã có chạy ban đêm) | Có |
| ST12 | Học phí và thanh toán PayOS | Có |
| ST13 | Hồ sơ cá nhân, checklist giấy tờ | Có |
| ST14 | Thông báo trong hệ thống và email (BR05) | Có |
| | Đăng ký tập sa hình thêm (BR16), lịch thi, điều kiện dự thi (BR17), phí phát sinh | Có |

### 3.5 Cổng giáo viên (TE)

| Mã | Chức năng | Trạng thái |
| --- | --- | --- |
| TE02 | Dashboard: số học viên, lịch sắp tới, cảnh báo chậm tiến độ (14 ngày không hoạt động) | Có |
| TE03 | Danh sách và hồ sơ học viên được phân công | Có |
| TE04 | Theo dõi lý thuyết, kết quả thi thử | Có |
| TE05 | Xem và xác nhận lịch thực hành do Admin tạo (BR03) | Có |
| TE06 | Ghi nhận buổi thực hành: điểm danh, giờ, nội dung, nhận xét, kỹ năng | Có |
| TE07 | Theo dõi DAT | Có |
| TE08 | Thông báo | Có |
| TE09 | Báo cáo | Có |
| TE10 | Yêu cầu điều chỉnh gửi Admin; duyệt chỉ ghi quyết định, không tự đổi dữ liệu | Có |
| | Lịch rảnh, bận, nghỉ phép; xác nhận đủ tay lái | Có |

Giáo viên không tạo lịch. Mỗi học viên một giáo viên phụ trách tại một thời điểm (BR11), đổi giáo viên có lưu lịch sử (BR02). Chưa có: giáo viên dạy thay, sửa buổi học đã ghi nhận.

### 3.6 Quản trị (AD)

| Mã | Chức năng | Trạng thái |
| --- | --- | --- |
| AD02, AD03, AD04, AD05 | Tài khoản, học viên (không hiện CCCD), giáo viên, phân công có lịch sử | Có |
| AD06 | Khóa học, lớp, đợt khai giảng; sửa học phí và đợt đóng (BR26) | Có |
| AD07 | Học liệu: chương, bài học, tài liệu | Có |
| AD08 | Câu hỏi (thêm, sửa, nhập CSV), cấu hình đề theo ngày hiệu lực, bộ đề, kết quả thi | Có |
| AD09 | Xe, lịch thực hành (chống trùng giờ giáo viên, xe, học viên), lịch lý thuyết (chống trùng giáo viên, lớp, phòng) | Có |
| AD10 | DAT: nhập file CSV/Excel, nhập tay có kiểm soát, xác minh, điều chỉnh có nhật ký; chưa có nhà cung cấp thật | Có |
| AD12, AD13 | Học phí, đợt đóng, giao dịch PayOS và tiền mặt, nhắc nợ | Có (chưa thử PayOS thật) |
| AD14 | Nội dung website: bài viết, hỏi đáp, thiết lập | Có |
| AD15 | Báo cáo, dashboard | Có |
| AD16 | Nhật ký hệ thống (`audit_logs`) | Có |
| | Kỳ thi (do Trường thông báo), điều kiện dự thi, kết quả "Đậu" hoặc "Thi lại" (BR19, BR22) | Có |

### 3.7 Thanh toán (tham chiếu skill `payos-integration`)

- Học phí B 16.500.000đ, C1 18.500.000đ (BR06); luôn 2 đợt, tổng bằng học phí (BR26). C1 chỉ một gói số sàn (BR23).
- Tạo link PayOS; webhook xác thực chữ ký rồi mới ghi nhận; chống ghi trùng bằng `orderCode` unique, cập nhật có điều kiện, mỗi hồ sơ một link đang chờ. Tiền mặt do kế toán ghi nhận, mỗi đợt một lần.
- Hồ sơ đã đăng ký giữ học phí đã chốt (`registrations.feeSchedule`).
- Đăng ký URL webhook với PayOS khi có HTTPS công khai; chưa thử với PayOS thật.

### 3.8 Thi thử và ngân hàng câu hỏi

- Một bộ 600 câu dùng chung B và C1 (60 câu điểm liệt, 318 câu có ảnh) (BR21).
- Đề B: 30 câu, 20 phút, đạt từ 27; đề C1: 35 câu, 22 phút, đạt từ 32; sai câu điểm liệt là không đạt (BR20). B có 20 bộ đề cố định, C1 18 bộ đề có lặp câu. Chưa áp quy định từ 01/03/2027.
- Chấm ở server; đề đang làm không trả đáp án đúng, giải thích, điểm liệt. Nộp quá giờ hơn 2 phút thì bỏ câu trả lời gửi lên. Đề ngẫu nhiên chưa theo ma trận chương (BR13).

### 3.9 DAT

- Nguồn dữ liệu: API (chưa có nhà cung cấp), file, nhập tay; luôn ghi rõ nguồn (BR07). Dữ liệu gốc không sửa; điều chỉnh có nhật ký.
- Mốc tối thiểu (BR08): B số tự động 710 km, 12 giờ; B số sàn 810 km, 20 giờ; C1 825 km, 24 giờ; đều bắt buộc có giờ ban đêm. Lưu trong database, không viết cứng. Cộng mọi phiên đã xác minh (BR12).
- Chưa chốt: dữ liệu nhập tay đã xác minh có tính vào tiến độ chính thức không (hiện không tính); phần giờ B số sàn được chạy xe số tự động (**CHỜ XÁC MINH**); nhà cung cấp DAT.

### 3.10 Điều kiện dự thi (BR17)

Admin chỉ duyệt khi đủ: lý thuyết (hoàn thành ít nhất 70% bài học và thi thử đạt), DAT đủ km, giờ và chạy đêm, điểm mô phỏng tại trung tâm từ 5.0, đóng đủ 100% học phí, thêm giáo viên xác nhận đủ tay lái. Điểm danh lý thuyết 70%: **Chưa làm, CHỜ XÁC MINH**.

### 3.11 Thông báo và nhắc nhở

Thông báo trong hệ thống và email (email chỉ gửi khi đã cấu hình SMTP). Nhắc tự động mỗi giờ (BR18): lịch thực hành trong 24 giờ tới; học phí đợt 2 trước 10 ngày và 3 ngày; mỗi nhắc gửi một lần cho mỗi người (`reminder_logs`). Học viên "Thi lại" nhận thông báo (BR22).

## 4. Yêu cầu phi chức năng

### 4.1 Bảo mật và dữ liệu cá nhân

- CCCD mã hóa AES-256-GCM, tìm trùng bằng HMAC-SHA256; thiếu khóa thì API từ chối (503), không lưu dạng chữ. Mất khóa mã hóa là mất CCCD đã lưu. CCCD và ngày sinh chỉ nhân viên đăng nhập có quyền xem.
- Cookie phiên HttpOnly, SameSite=Lax, Secure ở production. Mật khẩu hash bcrypt.
- Mọi route có kiểm tra vai trò; dữ liệu theo từng bản ghi lọc theo chủ sở hữu (học viên theo ghi danh của mình, giáo viên theo phân công đang hiệu lực).
- `audit_logs`, `dat_raw_records`, `dat_adjustment_logs` chỉ ghi thêm (trigger chặn sửa, xóa). Không ghi CCCD, ngày sinh, mật khẩu vào nhật ký.
- Khóa PayOS chỉ ở `apps/api`; không commit khóa, chỉ `.env.example`.

### 4.2 Toàn vẹn dữ liệu

Transaction cho đăng ký, đổi trạng thái, xếp lớp, tạo thanh toán, sửa học phí. Ràng buộc database chặn trùng giờ giáo viên, xe, học viên; chặn ghi trùng DAT đã xác minh; kiểm tra số liệu (CHECK). Chi tiết: [DATABASE.md](DATABASE.md) mục 5, 6, 11.4.

### 4.3 Hiệu năng

Web nhớ dữ liệu công khai 60 giây (quản trị sửa nội dung thì khách thấy chậm tối đa 60 giây); ảnh AVIF hoặc WebP. Đo trên máy phát triển: trang công khai trả đủ nội dung khoảng 0,01 giây, LCP trang chủ khoảng 0,18 giây. Chưa đo trên môi trường triển khai thật. Cổng đăng nhập không nhớ tạm.

### 4.4 Giao diện và khả năng sử dụng

Giao diện tiếng Việt, màu chính `#0279b8`, dùng được ở 390px và 1440px; các cổng đã duyệt bằng Playwright không tràn ngang. Hiệu ứng chuyển động chỉ bằng CSS và tắt khi máy bật giảm chuyển động. Nút và biểu mẫu cổng giáo viên cỡ lớn cho điện thoại.

### 4.5 Chất lượng và kiểm thử

Lệnh ở thư mục gốc: `npm run build`, `npm run lint`, `npm test`, `npm run test:e2e`. Test truy cập chéo ID cho học viên và giáo viên; test webhook thanh toán không ghi trùng. Kết quả hiện hành ở [PROGRESS.md](PROGRESS.md).

### 4.6 Triển khai và vận hành

Theo [DEPLOY_CHECKLIST.md](DEPLOY_CHECKLIST.md): Vercel, Render hoặc Railway (Docker), Neon (sao lưu trước mỗi lần migrate). Trước khi chạy thật phải đặt khóa mới, bỏ `SEED_TEST_PASSWORD`, khóa 5 tài khoản TEST, không đặt `NEXT_PUBLIC_DEMO=1`. Chưa triển khai thật.

## 5. Quy tắc nghiệp vụ

Bảng BR01 đến BR26 nằm đầy đủ ở [BUSINESS_RULES.md](BUSINESS_RULES.md); tóm tắt các nhóm:

| Nhóm | Mã |
| --- | --- |
| Tài khoản, đăng nhập | BR01, BR09, BR24, BR25 |
| Phân công, lịch | BR02, BR03, BR11, BR16, BR18 |
| Tiến độ, học tập | BR04, BR14, BR15 |
| DAT | BR07, BR08, BR12 |
| Thi và điều kiện dự thi | BR13, BR17, BR19 đến BR22 |
| Học phí, gói | BR06, BR23, BR26 |
| Hồ sơ tuyển sinh, thông báo | BR05, BR10 |

## 6. Dữ liệu

53 bảng, nhóm theo chức năng ([DATABASE.md](DATABASE.md), [ERD.md](ERD.md)):

| Nhóm | Bảng chính |
| --- | --- |
| Danh mục, tuyển sinh | `license_classes`, `courses`, `fee_installments`, `intakes`, `registrations`, `registration_logs`, `consultations`, `student_documents` |
| Người dùng | `users`, `student_profiles`, `teacher_profiles`, `audit_logs`, `settings` |
| Đào tạo | `classes`, `enrollments`, `teacher_assignments`, `teacher_requests`, `teacher_availabilities`, `learning_modules`, `lessons`, `learning_resources`, `student_lesson_progress` |
| Thi thử | `questions`, `answers`, `question_license_classes`, `exam_configs`, `exam_papers`, `exam_paper_questions`, `exam_attempts`, `exam_attempt_answers` |
| Thực hành, lịch | `vehicles`, `practice_schedules`, `practice_sessions`, `practice_evaluations`, `theory_schedules`, `extra_practice_bookings` |
| DAT | `dat_providers`, `dat_devices`, `dat_import_jobs`, `dat_raw_records`, `dat_sessions`, `dat_adjustment_logs`, `dat_requirements` |
| Tài chính | `payments`, `incidental_fees` |
| Kỳ thi | `exam_sessions`, `exam_registrations` |
| Nội dung, thông báo | `categories`, `posts`, `faqs`, `notifications`, `notification_recipients`, `reminder_logs` |

Dữ liệu cá nhân (CCCD, ngày sinh, SĐT, địa chỉ) và cách bảo vệ: [DATABASE.md](DATABASE.md) mục 4.

## 7. Điểm chưa chốt và việc chưa làm

| Mục | Trạng thái |
| --- | --- |
| Nội dung pháp luật trên web (xe được lái, thời hạn giấy phép, chương trình, đề thi từ 01/03/2027, điểm giấy phép, yêu cầu giấy tờ) | **CHỜ XÁC MINH**, chi tiết ở [DANH_SACH_CHO_XAC_MINH.md](DANH_SACH_CHO_XAC_MINH.md) |
| Dữ liệu DAT nhập tay đã xác minh có tính vào tiến độ chính thức | Chưa chốt |
| Giờ B số sàn chạy xe số tự động theo giai đoạn | **CHỜ XÁC MINH** |
| Thời hạn bảo lưu phần đã đạt khi thi lại (BR22) | **CHỜ XÁC MINH** |
| Nhà cung cấp DAT | Chưa chốt; vận hành bằng import file và nhập tay |
| Giáo viên đề xuất đổi lịch thực hành | Chưa chốt |
| Quy trình ghi nhận và điều chỉnh buổi thực hành | Chưa chốt |
| CONSULTANT xem trạng thái cần tư vấn của học phí | Chưa chốt (hiện chặn) |
| Biên nhận thanh toán lưu riêng (`payment_receipts`) | Chưa có bảng; muốn có phải đổi schema |
| Điểm danh lý thuyết (yêu cầu dự 70%), lịch lặp hằng tuần, nhắc lịch lý thuyết | Chưa làm |
| Chuyển học viên sang lớp khác (kèm rà trùng giờ với lịch tập lái) | Chưa có luồng |
| Chặn đăng ký khi đợt đủ sĩ số; chọn hạng cho chương học | Chưa làm |
| PayOS, Turnstile, SMTP trên môi trường thật | Chưa thử; cần khóa do người dùng điền |
| Logo chính thức, ảnh thật, email, Facebook trung tâm; xác nhận hotline có Zalo | Chờ người dùng cung cấp |
