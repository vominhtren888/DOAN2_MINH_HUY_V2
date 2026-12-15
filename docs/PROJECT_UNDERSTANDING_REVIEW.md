# Báo cáo đọc hiểu dự án Minh Huy

> **Bản chụp ngày 08/12/2026, không cập nhật tiếp.** Hiện trạng xem [PROGRESS.md](PROGRESS.md), quyết định xem [BUSINESS_RULES.md](BUSINESS_RULES.md).

Ngày 08/12/2026. Nguồn chuẩn: [Minh_Huy_File_Chot_Trien_Khai_v2.md](Minh_Huy_File_Chot_Trien_Khai_v2.md) (gọi tắt **V2**, trùng khít bản trong `Downloads/DOAN2NEW`). Không có `SRS.md`, `BUSINESS_RULES.md`, `API.md`; không có file tên `MINH_HUY_SCOPE_V2.md` (hiểu là V2).

## Kết luận nhanh

- Hiện mới có **khung dự án và database cho website tuyển sinh**. Chưa có chức năng nào cho người dùng.
- V2 mở rộng thành **hệ thống quản lý đào tạo**. Database hiện tại chỉ đáp ứng phần tuyển sinh, học phí, nội dung web.
- Bước vào Giai đoạn 3: **làm được phần nền ngay; chưa làm được đăng nhập 5 vai trò** cho tới khi duyệt bổ sung database.

## 1. Mục tiêu dự án

Hệ thống quản lý và đào tạo lái xe ô tô hạng **B, C1**: website công khai, cổng học viên, cổng giáo viên, khu quản trị (kèm tư vấn, kế toán), học lý thuyết, thi thử, quản lý thực hành, theo dõi DAT, học phí qua PayOS. `laixeanninh.vn` chỉ tham khảo bố cục.

Ngoài phạm vi: hoàn tiền tự động, kết nối hệ thống sát hạch của Bộ Công an, DAT thời gian thực khi chưa có nhà cung cấp, quản lý cabin thành hệ thống riêng, app điện thoại riêng, hạng A1/A.

## 2. Năm vai trò

| Vai trò | Tên | Được làm | Không được |
| --- | --- | --- | --- |
| `ADMIN` | Quản trị viên | Toàn bộ trung tâm: tài khoản, tuyển sinh, phân công, lớp, học liệu, thực hành, DAT, tài chính, nội dung, nhật ký | |
| `CONSULTANT` | Tư vấn viên | Tiếp nhận đăng ký, tư vấn, hồ sơ tuyển sinh | Cấp quyền Admin, sửa DAT gốc, xác nhận thanh toán |
| `ACCOUNTANT` | Kế toán | Học phí, công nợ, đợt thu, biên nhận, PayOS, đối soát | Sửa kết quả học, thực hành, DAT |
| `TEACHER` | Giáo viên | Học viên **được phân công**: tiến độ, lịch, buổi thực hành, nhận xét, DAT, thông báo, báo cáo | Xem học viên khác; sửa học phí, tài khoản, DAT gốc |
| `STUDENT` | Học viên | Học, luyện tập, thi thử, xem lịch, tiến độ, DAT, học phí **của mình** | Xem dữ liệu người khác |

Không có vai trò `STAFF`. Quyền kiểm tra ở backend, theo cả vai trò lẫn từng bản ghi.

## 3. Quy trình nghiệp vụ

1. **Tuyển sinh:** khách đăng ký → tư vấn viên tiếp nhận → Admin duyệt, ghi danh khóa/lớp → tạo tài khoản học viên → phân công giáo viên (lưu lịch sử: ai, khi nào, giáo viên cũ/mới, lý do).
2. **Lý thuyết:** Admin quản lý học liệu → học viên học, luyện tập, thi thử → lưu kết quả → giáo viên theo dõi → Admin giám sát. Mở bài không tính là học xong.
3. **Thực hành:** Admin quản lý xe, phân công → giáo viên quản lý lịch, ghi buổi học, đánh giá → học viên xem.
4. **DAT:** nhận qua API nhà cung cấp (khi có), file Excel/CSV, hoặc nhập tay có kiểm soát. Giữ nguyên dữ liệu gốc, sửa bằng bản ghi điều chỉnh; phân biệt đã đồng bộ, đã đối chiếu, nhập tay, chưa xác minh.
5. **Thanh toán:** hai đợt 50% hoặc đóng đủ; backend tạo giao dịch chờ với `orderCode` duy nhất → PayOS/VietQR → chỉ webhook đúng chữ ký và số tiền mới xác nhận → kế toán đối soát.

Trạng thái **tuyển sinh** và trạng thái **đào tạo** là hai nhóm riêng.

## 4. Kiến trúc kỹ thuật

Monorepo npm: `apps/web` (Next.js App Router, TypeScript, Tailwind, :3000), `apps/api` (NestJS 12, REST, Prisma 6, :3001), `packages/shared`. PostgreSQL trên Neon. Đăng nhập JWT + Passport + bcrypt; phân quyền RBAC + theo tài nguyên. PayOS, Jest, Supertest, Playwright. Triển khai Vercel + Render/Railway/VPS. Chi tiết: [ARCHITECTURE.md](ARCHITECTURE.md).

## 5. Module frontend (đều chưa làm)

| Khu | Trang |
| --- | --- |
| Công khai | trang chủ, khóa B, khóa C1, học phí, lịch khai giảng, quy định mới, đăng ký, tra cứu, thi thử, tin tức, hỏi đáp, giới thiệu, liên hệ |
| `/student` | dashboard, khóa học, lý thuyết, luyện tập, thi thử, tiến độ, lịch, thực hành, DAT, học phí, hồ sơ, thông báo |
| `/teacher` | dashboard, học viên, tiến độ lý thuyết, lịch, buổi thực hành, DAT, báo cáo, thông báo |
| `/admin` | tài khoản, học viên, giáo viên, phân công, khóa, lớp, học liệu, câu hỏi, kết quả thi, thực hành, xe, DAT, tuyển sinh, học phí, nội dung, báo cáo, cấu hình |

## 6. Module backend (đều chưa làm)

| Nhóm | Module |
| --- | --- |
| Nền tảng | common, prisma, auth, users, roles-permissions, audit-logs |
| Người dùng | students, teachers, teacher-assignments, consultants, accountants |
| Đào tạo | courses, classes, intakes, enrollments, registrations |
| Lý thuyết | learning-content, learning-progress, questions, exams, exam-attempts |
| Thực hành | driving-practice, vehicles, dat (providers, devices, imports, records, sessions, reports) |
| Khác | payments, posts, categories, faqs, notifications, reports, settings |

Đề xuất khi làm: không tạo module riêng cho `consultants`, `accountants`, `roles-permissions` nếu chúng không có dữ liệu riêng (vai trò là enum, quyền nằm ở guard). Cần bạn đồng ý vì V2 có liệt kê.

## 7. Dữ liệu

Database hiện có 15 bảng: `license_classes`, `courses`, `fee_installments`, `intakes`, `registrations`, `registration_logs`, `consultations`, `payments`, `users`, `categories`, `posts`, `faqs`, `questions`, `answers`, `settings`.

### So với V2

| Nhóm V2 | Hiện trạng |
| --- | --- |
| users, role | Có `users`, nhưng enum chỉ có 3 vai trò, **thiếu `TEACHER`, `STUDENT`** |
| Hồ sơ học viên, giáo viên, nhân viên | Thiếu; học viên đăng ký chưa nối được với tài khoản |
| Nhật ký thao tác (`audit_logs`) | Thiếu (chỉ có `registration_logs`) |
| Lớp, ghi danh | Thiếu `classes`, `enrollments` |
| Phân công giáo viên có lịch sử | Thiếu `teacher_assignments` |
| Học liệu, tiến độ | Thiếu toàn bộ |
| Câu hỏi, thi thử | Có `questions`, `answers`; thiếu hạng, chương, cấu hình đề, lần thi |
| Thực hành, xe, DAT | Thiếu toàn bộ |
| Biên nhận | Thiếu `payment_receipts` |
| Thông báo | Thiếu |
| Tuyển sinh, học phí, nội dung, thiết lập | Đủ cho phần website |

### Đánh giá phần đã có

- Tốt: khóa ngoại, unique, index; chống ghi trùng thanh toán và đăng ký trùng CCCD (đã thử trên Neon); chốt học phí lúc đăng ký (`feeSchedule`); thiết kế mã hóa CCCD.
- Phải sửa theo V2: `RegistrationStatus` gộp tuyển sinh với đào tạo. Index chống đăng ký trùng đang dựa vào các trạng thái này nên phải sửa cùng lúc.
- Chưa có: khóa ngoại nào phục vụ kiểm tra quyền của giáo viên và học viên.

Mọi bổ sung làm bằng migration mới, chỉ thêm, không xóa dữ liệu. **Chưa thiết kế, chưa chạy gì trong lần này.**

## 8. Quy tắc bảo mật

- Quyền kiểm tra ở backend; học viên lọc theo tài khoản đang đăng nhập, giáo viên lọc theo phân công còn hiệu lực; phải thử truy cập chéo ID.
- Mật khẩu băm bcrypt. Khóa API, chuỗi kết nối chỉ ở `.env`, không vào Git.
- CCCD mã hóa; CCCD, ngày sinh, địa chỉ không trả qua API công khai, không ghi log; form có ô đồng ý.
- PayOS: chỉ webhook đã xác thực; xử lý gọi trùng.
- DAT gốc không ghi đè; chỉnh sửa có nhật ký.
- Không dữ liệu mẫu nào được hiển thị như dữ liệu thật; không chạy migration phá dữ liệu.

## 9. Trạng thái repository

### Đã có và hoạt động (kiểm tra lại hôm nay)

- `build`, `lint`, `test`, `test:e2e` đều chạy qua. Chỉ có **3 test mẫu**, không test nghiệp vụ nào.
- 2 migration đã áp lên Neon, `migrate status` báo khớp.
- Seed: 2 hạng, 4 gói, 8 đợt đóng, 9 thiết lập (nạp lúc dựng database).
- Ràng buộc chống trùng link PayOS, tiền mặt, CCCD, số tiền âm (thử lúc dựng, dữ liệu thử đã hủy).

### Đã có nhưng chưa kiểm thử

- Quy tắc xóa dây chuyền và các ràng buộc còn lại trong database.
- Chạy lại seed lần hai.
- API chưa từng đọc database (chưa có `PrismaService`).

### Chưa triển khai

- Backend: chỉ có `GET /` trả "Hello World!". Chưa có đăng nhập, phân quyền, validation, xử lý lỗi, log, Swagger.
- Frontend: trang mẫu của Next.js (tiêu đề "Create Next App", `lang="en"`).
- Mã hóa CCCD, PayOS, email, chống spam, triển khai.

### Rủi ro hiện tại

- Phần chuyển sang `apps/`, migration `design_v2` và toàn bộ tài liệu **chưa commit**.
- `DATABASE_URL` trong `.env` lúc dựng database là loại pooled (`-pooler`); `db:setup` nên dùng kết nối trực tiếp.
- `NATIONAL_ID_ENC_KEY`, `NATIONAL_ID_HMAC_KEY`, `JWT_SECRET` chưa được thiết lập lúc dựng database; cần trước khi làm đăng nhập và đăng ký.

### Skill

Đủ cả 11 skill được hỏi (`react-best-practices` cài với tên `vercel-react-best-practices`); ngoài ra có `nestjs-data`, `nestjs-production`.

| Skill | Dùng khi |
| --- | --- |
| `minh-huy-domain`, `payos-integration` | nghiệp vụ, thanh toán |
| `nestjs`, `nestjs-feature`, `nestjs-testing`, `nestjs-production` | viết backend |
| `nestjs-auth` | đăng nhập; skill khuyên dùng gói khác, **V2 chốt Passport + bcrypt nên theo V2** |
| `nestjs-data` | nói về Drizzle/TypeORM, không áp dụng cho Prisma |
| `prisma-client-api` | truy vấn |
| `prisma-orm-setup` | sửa kết nối; giữ Prisma 6, không nâng lên 8 |
| `frontend-design`, `web-design-guidelines`, `vercel-react-best-practices` | làm giao diện |

## 10. Điểm chưa khớp

| # | Mâu thuẫn | Xử lý trong lần này |
| --- | --- | --- |
| 1 | Học phí C1: V2 ghi **18.000.000đ, chờ xác nhận**; bạn đã chốt **18.500.000đ** và database đang dùng số này | Các tài liệu khác ghi 18,5 triệu. **Không sửa V2** |
| 2 | Database 3 vai trò, V2 cần 5 | Đã xong 09/12/2026 (migration `training_schema`) |
| 3 | 8 trạng thái hồ sơ đã nằm trong database nhưng V2 yêu cầu xác nhận và tách khỏi đào tạo | Đánh dấu "tạm" |
| 4 | `CLAUDE.md`, skill, kế hoạch cũ ghi "không làm DAT", 3 vai trò | Đã sửa theo V2 |
| 5 | V2 tự lệch: cây thư mục có `consultant/`, `accountant/`; phần sitemap nói dùng chung `/admin` | Tài liệu theo sitemap (`/admin`), chờ bạn xác nhận |
| 6 | Tra cứu công khai: V2 "chỉ hiện trạng thái không nhạy cảm"; thiết kế cũ còn hiện các khoản đã đóng | Chờ quyết định |
| 7 | Tin tức: V2 cho tư vấn viên "theo quyền nếu được cấp", route lại ghi chỉ `ADMIN` | Tạm chỉ `ADMIN` |
| 8 | Kế hoạch cũ 7 giai đoạn, V2 12 tuần | Đã theo V2 |

## 11. Đang chờ quyết định

**Chặn Giai đoạn 3**

- Tài khoản học viên: tự kích hoạt sau khi duyệt, hay Admin gửi lời mời để tự đặt mật khẩu?
- Duyệt migration bổ sung: vai trò `TEACHER`, `STUDENT`, hồ sơ, nhật ký thao tác.

**Chặn các giai đoạn sau**

- ~~Danh sách trạng thái tuyển sinh và trạng thái đào tạo.~~ Đã chốt 09/12/2026 ([DATABASE.md](DATABASE.md) mục 11.2).
- Phân công giáo viên theo học viên hay theo lớp.
- Công thức tiến độ lý thuyết; học liệu thật.
- Ai tạo lịch thực hành; quy trình điểm danh, đánh giá, ai được sửa.
- Nhà cung cấp DAT, thiết bị, xe.
- Kênh thông báo (email, SMS, Zalo, trong hệ thống).
- Sĩ số lớp; ý nghĩa "khai giảng ngày 1–15".
- Email, Zalo, Facebook, tên miền, sân tập, số xe, ảnh, logo.
- Pháp lý: toàn bộ mục "Điểm chưa chắc" trong V2.

## 12. Mức độ sẵn sàng cho Giai đoạn 3 (tuần 3 của V2: nền tảng backend)

| Việc | Sẵn sàng? |
| --- | --- |
| Kết nối Prisma, validation, xử lý lỗi, log, Swagger | **Làm được ngay**, không đụng database |
| Đăng nhập JWT cho `ADMIN`, `CONSULTANT`, `ACCOUNTANT` | Làm được với bảng hiện có |
| Đủ 5 vai trò, hồ sơ, nhật ký thao tác | **Chưa**, cần duyệt migration |
| Tài khoản học viên | **Chưa**, cần chốt cách cấp |

Đề xuất thứ tự: commit phần hiện có → duyệt thiết kế migration cho 5 vai trò, hồ sơ, nhật ký → làm phần nền → Auth → Users. Mỗi bước dừng để duyệt.
