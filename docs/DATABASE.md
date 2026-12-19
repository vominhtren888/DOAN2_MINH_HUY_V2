# Thiết kế database

PostgreSQL cục bộ (từ 16/12/2026 không dùng Neon nữa; các ghi chú "áp lên Neon" bên dưới là lịch sử), Prisma 6. Schema: [schema.prisma](../apps/api/prisma/schema.prisma). Sơ đồ: [ERD.md](ERD.md). Kiến trúc: [ARCHITECTURE.md](ARCHITECTURE.md).

> **Từ 16/12/2026 (Lệnh 1):** schema nằm ở `supabase/migrations/` (SQL, RLS đã bật cho 53 bảng, chưa có policy). `apps/api/prisma` đã chuyển thành `reference/apps-api-nestjs/prisma` chỉ để tham khảo. Các đường dẫn `apps/api/...` bên dưới là lịch sử.

**Trạng thái:** 44 bảng đã áp lên Neon ngày 09/12/2026, kèm bảng thứ 45 `teacher_requests` (migration `20261209200000_teacher_requests`, đã được duyệt, đã áp lên Neon; lưu yêu cầu TE10: loại, học viên, nội dung, trạng thái chờ/duyệt/từ chối, người duyệt). Mục 1 đến 8 và 10 mô tả 16 bảng tuyển sinh, học phí, nội dung; 28 bảng đào tạo, thực hành, DAT, thông báo ở mục 11. Phần V2 còn thiếu: mục 9.

## 1. Bảng

16 bảng: 14 bảng yêu cầu, `consultations` (đăng ký tư vấn nhanh, PUB03) và `dat_requirements` (mốc DAT, BR08). 15 bảng đầu có từ migration `init`, `design_v2` bổ sung; `dat_requirements` từ migration `dat_requirements`.

| Bảng | Khóa chính | Khóa ngoại | Unique | Index thêm |
| --- | --- | --- | --- | --- |
| license_classes | code | | | |
| courses | id | licenseClassCode | (licenseClassCode, transmission) | |
| fee_installments | id | courseId | (courseId, order) | |
| dat_requirements | (licenseClassCode, transmission) | licenseClassCode | | |
| intakes | id | licenseClassCode | (licenseClassCode, startDate) | (status, startDate) |
| registrations | id | courseId, intakeId | code | phone, (status, createdAt), createdAt, courseId, intakeId, nationalIdHash |
| registration_logs | id | registrationId, changedById | | (registrationId, createdAt), changedById |
| consultations | id | licenseClass | | (handled, createdAt) |
| payments | id | registrationId, recordedById | orderCode | registrationId, (status, createdAt), paidAt, transactionRef |
| users | id | | email | |
| categories | id | | slug | |
| posts | id | categoryId | slug | publishedAt, (categoryId, publishedAt) |
| faqs | id | | | (group, order) |
| questions | id | | | |
| answers | id | questionId | | questionId |
| settings | key | | | |

Mọi bảng có `createdAt`, `updatedAt`, trừ `registration_logs` chỉ có `createdAt` vì là nhật ký chỉ ghi thêm, không sửa.

## 2. Enum trạng thái

| Enum | Giá trị |
| --- | --- |
| RegistrationStatus | 8 trạng thái tuyển sinh, xem mục 11.2 |
| PaymentStatus | PENDING, PAID, CANCELLED, EXPIRED |
| PaymentChannel | PAYOS, CASH |
| IntakeStatus (mới) | OPEN, CLOSED, CANCELLED. "Hết chỗ" được tính, không lưu |
| Transmission | MANUAL, AUTO |
| Role | ADMIN, CONSULTANT, ACCOUNTANT, TEACHER, STUDENT |

Thứ tự chuyển trạng thái hồ sơ kiểm tra ở service, không ở database.

## 3. Thay đổi so với migration `init`

| Thay đổi | Lý do |
| --- | --- |
| `createdAt`, `updatedAt` cho các bảng còn thiếu | yêu cầu |
| `intakes.isOpen` → `status` | phạm vi ghi đợt khai giảng có trạng thái |
| `registrations.nationalId` lưu bản mã hóa, thêm `nationalIdHash` | bảo vệ CCCD |
| `registrations.feeSchedule` | chốt học phí lúc đăng ký; sửa bảng giá (AD12) không đổi số tiền của hồ sơ cũ |
| `registration_logs.note` | ghi chú cuộc gọi (AD11) |
| `consultations.consentAt`, khóa ngoại hạng | form thu dữ liệu cá nhân phải có đồng ý |
| `payments.orderCode` tự tăng | không bao giờ sinh trùng |
| `payments.recordedById` | biết ai ghi nhận tiền mặt |
| `users.isActive`, `answers.order` | khóa tài khoản; giữ thứ tự đáp án |

Khác thiết kế phạm vi ban đầu (giữ như `init`): đợt khai giảng gắn với **hạng** (chung cho số sàn và tự động), không gắn với gói; "số chỗ còn" được tính, không lưu thành cột.

## 4. Dữ liệu cá nhân

- **CCCD:** backend mã hóa AES-256-GCM (`node:crypto`, IV ngẫu nhiên mỗi bản ghi), lưu `iv.tag.ciphertext`. `nationalIdHash` là HMAC-SHA256 với khóa riêng. Hai khóa `NATIONAL_ID_ENC_KEY`, `NATIONAL_ID_HMAC_KEY` chỉ nằm trong `.env`. **Mất khóa mã hóa là mất CCCD**, phải sao lưu khóa tách khỏi database.
- **Ngày sinh, SĐT, địa chỉ:** không mã hóa (cần kiểm tra tuổi, tìm kiếm); bảo vệ bằng phân quyền.
- **API:** dùng `select` liệt kê cột trả về. API công khai (tra cứu bằng SĐT + mã) chỉ trả trạng thái, hạng, đợt khai giảng, các khoản đã đóng. V2 ghi "chỉ hiện trạng thái không nhạy cảm": việc hiện khoản đã đóng đang chờ quyết định.
- **Phân quyền:** ADMIN xem tất cả; chỉ ADMIN xem CCCD đầy đủ (BR24, chốt 09/12/2026); CONSULTANT xem tên, SĐT và CCCD che dạng `079200******`, cùng cảnh báo trùng CCCD (so `nationalIdHash`, không lộ số); ACCOUNTANT xem tên, SĐT, mã đăng ký, thanh toán, không xem CCCD và ngày sinh. Xuất Excel che CCCD, chỉ ADMIN xuất đầy đủ.
- **Mã đăng ký:** ngẫu nhiên từ `crypto`, không đoán được; endpoint tra cứu giới hạn tần suất.
- Không ghi CCCD, ngày sinh vào log. `webhookData` chứa thông tin tài khoản người chuyển: chỉ ADMIN, ACCOUNTANT xem.

## 5. Chống ghi nhận thanh toán trùng

1. `orderCode` unique.
2. Webhook đã `verify()` chỉ cập nhật khi còn `PENDING` và đúng số tiền; gọi lần hai khớp 0 dòng. Khớp 0 dòng mà giao dịch đang `CANCELLED`/`EXPIRED` thì xử lý theo mục 8.
3. Mỗi hồ sơ chỉ có một link PayOS đang chờ (partial unique index). Muốn tạo link mới phải hủy link cũ trên PayOS trước.
4. Tiền mặt: mỗi đợt chỉ ghi `PAID` một lần (partial unique index), chống bấm hai lần.
5. Trước khi tạo link hoặc ghi tiền mặt: khóa dòng hồ sơ, kiểm tra đợt đó (hoặc đóng đủ) chưa được đóng.

Không đặt unique "một đợt chỉ một giao dịch PAID" cho PayOS: nếu khách vừa nộp tiền mặt vừa chuyển khoản thì tiền đã vào thật, vẫn phải ghi lại để hoàn tay.

```ts
// Webhook: data lấy từ payos.webhooks.verify(body)
const { count } = await prisma.payment.updateMany({
  where: { orderCode: data.orderCode, amount: data.amount, channel: 'PAYOS', status: 'PENDING' },
  data: { status: 'PAID', paidAt: new Date(), transactionRef: data.reference, webhookData: body },
});
if (count === 1) await sendReceipt(data.orderCode); // gửi sau khi đã ghi, đúng một lần
```

## 6. Transaction

| Việc | Trong một `$transaction` |
| --- | --- |
| Đăng ký khóa học | đọc học phí, kiểm tra đợt `OPEN` đúng hạng, tạo hồ sơ (`feeSchedule`) và log đầu |
| Đổi trạng thái | `updateMany` theo trạng thái cũ (chống hai người sửa cùng lúc), ghi log |
| Xếp lớp | khóa dòng đợt khai giảng, đếm chỗ, đổi trạng thái, ghi log |
| Tạo thanh toán / tiền mặt | khóa dòng hồ sơ, tính số tiền còn phải đóng, tạo `payments` |
| Sửa học phí | cập nhật `courses` và `fee_installments`, kiểm tra tổng đợt bằng học phí |

Khóa dòng: ``await tx.$queryRaw`SELECT id FROM intakes WHERE id = ${id} FOR UPDATE` ``. Gọi PayOS và gửi email nằm **ngoài** transaction.

Chỗ đã dùng = hồ sơ chưa hủy của đợt mà trạng thái từ `ASSIGNED` trở đi hoặc đã có khoản `PAID`.

## 7. Migration

File: `apps/api/prisma/migrations/20261208160000_design_v2/migration.sql`. Phần viết tay (partial unique index, CHECK, giá trị đầu của `orderCode`, chuyển `isOpen` sang `status`) nằm trong file đó; Prisma 6 không mô tả được trong schema.

Áp bằng `npm run db:setup` (`migrate deploy`). Không dùng `migrate reset` hay `db push`.

Trước khi áp, `registrations` và `consultations` phải đang rỗng, vì cột bắt buộc mới không có giá trị mặc định.

Khi tạo migration sau này, đọc SQL sinh ra và bỏ mọi lệnh `DROP INDEX` nhắm vào index viết tay.

## 8. Đã duyệt ngày 08/12/2026

1. Một CCCD không đăng ký trùng cùng gói khi hồ sơ cũ chưa hủy hoặc chưa cấp bằng.
2. Quyền xem CCCD theo mục 4 (đổi 09/12/2026: chỉ ADMIN xem đầy đủ).

## 8b. Migration 7 (`20261209230000_exam_result_retake_only`, 09/12/2026)

Bỏ giá trị `FAILED` khỏi enum `ExamResult` (còn `PASSED`, `RETAKE`); dòng `exam_registrations` đang `FAILED` chuyển sang `RETAKE` trước khi đổi kiểu. Không có `DROP INDEX`.
3. Link đã `CANCELLED`/`EXPIRED` mà webhook báo trả tiền: không tự đổi trạng thái, lưu `webhookData` và báo kế toán.

Còn mở: sĩ số lớp và ý nghĩa "khai giảng ngày 1–15".

## 8c. Migration 9 (`20261211000000_theory_schedules`, đã áp lên Neon 11/12/2026, cùng migration 7)

Bảng `theory_schedules` (lịch lý thuyết theo lớp, ST09): `classId`, `teacherId`, `startsAt`, `endsAt`, `room`, `meetingUrl`, `content`, `status` (dùng `ScheduleStatus`), `createdById`. Phần viết tay: CHECK giờ kết thúc sau giờ bắt đầu, CHECK có phòng hoặc link, EXCLUDE chống trùng giờ theo giáo viên và theo lớp (bỏ qua buổi đã hủy). Chỉ thêm, không đụng bảng cũ.

## 9. Còn thiếu so với V2

`payment_receipts` (tuần 10), `staff_profiles`, `learning_activity_logs`, lịch sử luyện tập theo chương, yêu cầu điều chỉnh của giáo viên (TE10). Mọi bổ sung là migration mới, không xóa dữ liệu.

## 10. Từ điển tên (tiếng Việt)

Tên trong code giữ tiếng Anh; bảng này để tra nghĩa.

### Bảng và cột

`id` số định danh, `createdAt` ngày tạo, `updatedAt` ngày sửa, `order` thứ tự: dùng chung cho nhiều bảng.

| Tên | Nghĩa | Cột |
| --- | --- | --- |
| `license_classes` | Hạng bằng | `code` mã hạng, `name` tên, `vehicles` xe được lái, `minAge` tuổi tối thiểu, `validityYears` số năm hiệu lực, `trainingHoursManual` giờ học số sàn, `trainingHoursAuto` giờ học số tự động, `trainingKm` số km |
| `courses` | Gói học | `licenseClassCode` mã hạng, `transmission` hộp số, `tuition` học phí, `description` mô tả |
| `fee_installments` | Đợt đóng học phí | `courseId` gói, `amount` số tiền, `dueNote` hạn đóng |
| `dat_requirements` | Mốc DAT tối thiểu | `minKm` số km, `minHours` giờ đường trường, `requiresNight` bắt buộc có giờ ban đêm |
| `intakes` | Đợt khai giảng | `startDate` ngày khai giảng, `capacity` sĩ số, `status` trạng thái |
| `registrations` | Hồ sơ đăng ký học | `code` mã đăng ký, `fullName` họ tên, `birthDate` ngày sinh, `phone` SĐT, `email`, `nationalIdEnc` CCCD đã mã hóa, `nationalIdHash` dấu vân CCCD, `address` địa chỉ, `currentLicense` bằng đang có, `consentAt` lúc đồng ý xử lý dữ liệu, `feeSchedule` học phí từng đợt, `intakeId` đợt khai giảng, `note` ghi chú |
| `registration_logs` | Lịch sử hồ sơ | `registrationId` hồ sơ, `oldStatus` trạng thái cũ, `newStatus` trạng thái mới, `changedById` người đổi |
| `consultations` | Đăng ký tư vấn | `message` lời nhắn, `handled` đã xử lý |
| `payments` | Giao dịch | `installment` đợt (trống = đóng đủ), `orderCode` mã đơn, `amount` số tiền, `channel` hình thức, `transactionRef` mã giao dịch ngân hàng, `checkoutUrl` link thanh toán, `paidAt` lúc trả, `recordedById` người ghi nhận, `webhookData` dữ liệu PayOS gửi về |
| `users` | Tài khoản | `passwordHash` mật khẩu đã băm, `role` vai trò, `isActive` đang hoạt động |
| `categories`, `posts` | Chuyên mục, bài viết | `slug` đường dẫn, `title` tiêu đề, `summary` tóm tắt, `content` nội dung, `imageUrl` ảnh, `publishedAt` ngày đăng |
| `faqs` | Hỏi đáp | `group` nhóm, `question` câu hỏi, `answer` trả lời |
| `questions`, `answers` | Câu hỏi thi, đáp án | `isCritical` câu điểm liệt, `isCorrect` đáp án đúng |
| `settings` | Thiết lập | `key` tên, `value` giá trị |

### Giá trị trạng thái

| Giá trị | Nghĩa |
| --- | --- |
| `NEW`, `CONSULTED`, `DOCUMENTS_RECEIVED`, `ASSIGNED` | Mới đăng ký, đã tư vấn, đã nhận hồ sơ, đã xếp lớp |
| `STUDYING`, `EXAMINING`, `LICENSED`, `CANCELLED` | Đang học, đang thi, đã cấp bằng, đã hủy |
| `PENDING`, `PAID`, `EXPIRED` | Chờ trả, đã trả, hết hạn |
| `OPEN`, `CLOSED` | Đang nhận, ngừng nhận |
| `MANUAL`, `AUTO` | Số sàn, số tự động (hạng C1 chỉ `MANUAL`, BR23) |
| `PAYOS`, `CASH` | Chuyển khoản qua PayOS, thu tại quầy (tiền mặt hoặc chuyển khoản, BR28). Từ migration `20261216090000_cho_thu_le_nhieu_lan` một đợt có thể có nhiều phiếu `CASH` `PAID` (đóng lẻ); đã bỏ chỉ mục duy nhất `payments_one_paid_cash` |
| `ADMIN`, `CONSULTANT`, `ACCOUNTANT`, `TEACHER`, `STUDENT` | Quản trị, tư vấn viên, kế toán, giáo viên, học viên |

### Biến môi trường

| Biến | Nghĩa |
| --- | --- |
| `DATABASE_URL` | Chuỗi kết nối database |
| `PORT`, `WEB_URL` | Cổng của API, địa chỉ trang web |
| `NATIONAL_ID_ENC_KEY`, `NATIONAL_ID_HMAC_KEY` | Khóa mã hóa CCCD, khóa tạo dấu vân CCCD |
| `JWT_SECRET` | Khóa ký phiên đăng nhập |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `ADMIN_NOTIFY_EMAIL` | Máy chủ gửi thư, tài khoản, nơi nhận thông báo |
| `TURNSTILE_SECRET_KEY` | Khóa chống spam |
| `PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY` | Ba khóa của PayOS |

## 11. Giai đoạn 2: đào tạo, thực hành, DAT (đã duyệt 09/12/2026)

Migration `training_schema` (28 bảng mới) và `training_constraints` (viết tay, mục 11.4), đã áp lên Neon ngày 09/12/2026. Thử ràng buộc trên database tạm: [check-constraints.mjs](../apps/api/prisma/check-constraints.mjs) (không chạy trên database thật).

### 11.1 Thay đổi trên 16 bảng cũ

Không xóa, không đổi tên bảng, cột, giá trị enum. `users` không đổi: `email` vẫn bắt buộc.

| Chỗ | Thay đổi |
| --- | --- |
| `Role` | thêm `TEACHER`, `STUDENT` |
| `RegistrationStatus` | thêm `DOCUMENTS_PENDING`, `APPROVED`, `REJECTED` |
| `questions` | thêm `explanation`, `moduleId`, `isActive` |
| index `registrations_one_active` | tạo lại để bỏ qua cả `REJECTED` (chỉ đổi index, không đụng dữ liệu) |

### 11.2 Tám trạng thái hồ sơ tuyển sinh

| # | Giá trị | Nghĩa | Chuyển tới | Người chuyển |
| --- | --- | --- | --- | --- |
| 1 | `NEW` | Mới đăng ký | 2, 8 | CONSULTANT, ADMIN |
| 2 | `CONSULTED` | Đã tư vấn | 3, 4, 8 | CONSULTANT, ADMIN |
| 3 | `DOCUMENTS_PENDING` | Chờ bổ sung hồ sơ | 4, 7, 8 | CONSULTANT, ADMIN (7 chỉ ADMIN) |
| 4 | `DOCUMENTS_RECEIVED` | Đã nhận đủ hồ sơ | 3, 5, 7, 8 | 3, 8: CONSULTANT, ADMIN; 5, 7: ADMIN |
| 5 | `APPROVED` | Đã duyệt | 6, 8 | ADMIN |
| 6 | `ASSIGNED` | Đã ghi danh, xếp lớp (điểm cuối) | | |
| 7 | `REJECTED` | Từ chối, không đủ điều kiện (điểm cuối) | | |
| 8 | `CANCELLED` | Khách hủy (điểm cuối) | | |

- Chuyển sang `ASSIGNED` thì tạo `enrollments` trong cùng transaction. Từ đó theo dõi bằng trạng thái đào tạo `TrainingStatus`: `STUDYING`, `SUSPENDED` (bảo lưu), `COMPLETED`, `EXAMINING`, `LICENSED`, `DROPPED`.
- `STUDYING`, `EXAMINING`, `LICENSED` còn lại trong enum cũ nhưng ngừng dùng; CHECK trên `registrations` chặn ghi mới. Lúc áp, database chưa có hồ sơ nào.
- Danh sách này thay chuỗi trạng thái tạm ở mục 2.

### 11.3 ERD

Tài khoản, ghi danh, phân công:

```mermaid
erDiagram
    users ||--o| student_profiles : "hồ sơ"
    users ||--o| teacher_profiles : "hồ sơ"
    users |o--o{ audit_logs : "thao tác"
    student_profiles ||--o{ enrollments : "ghi danh"
    registrations ||--o| enrollments : "thành"
    classes |o--o{ enrollments : "gồm"
    license_classes ||--o{ classes : "hạng"
    intakes |o--o{ classes : "đợt"
    enrollments ||--o{ teacher_assignments : "lịch sử phân công"
    teacher_profiles ||--o{ teacher_assignments : "phụ trách"
```

Học liệu và thi thử:

```mermaid
erDiagram
    learning_modules ||--o{ lessons : "chương gồm bài"
    lessons ||--o{ learning_resources : "tài liệu"
    lessons ||--o{ student_lesson_progress : ""
    enrollments ||--o{ student_lesson_progress : "tiến độ"
    learning_modules |o--o{ questions : "chủ đề"
    questions ||--o{ answers : "đáp án"
    questions ||--o{ question_license_classes : "áp dụng"
    license_classes ||--o{ question_license_classes : ""
    license_classes ||--o{ exam_configs : "theo ngày hiệu lực"
    exam_configs ||--o{ exam_papers : "bộ đề cố định"
    exam_papers ||--o{ exam_paper_questions : ""
    questions ||--o{ exam_paper_questions : ""
    exam_configs ||--o{ exam_attempts : ""
    exam_papers |o--o{ exam_attempts : "trống = ngẫu nhiên"
    enrollments ||--o{ exam_attempts : "thi thử"
    exam_attempts ||--o{ exam_attempt_answers : ""
    questions ||--o{ exam_attempt_answers : ""
    answers |o--o{ exam_attempt_answers : "đã chọn"
```

Thực hành và DAT:

```mermaid
erDiagram
    enrollments ||--o{ practice_schedules : "lịch"
    teacher_profiles ||--o{ practice_schedules : "dạy"
    vehicles |o--o{ practice_schedules : "xe"
    practice_schedules ||--o| practice_sessions : "buổi thực tế"
    practice_sessions ||--o{ practice_evaluations : "kỹ năng"
    dat_providers ||--o{ dat_devices : "thiết bị"
    vehicles |o--o{ dat_devices : "đang gắn"
    dat_providers |o--o{ dat_import_jobs : "nguồn"
    dat_import_jobs ||--o{ dat_raw_records : "dữ liệu gốc"
    dat_raw_records ||--o| dat_sessions : "xử lý thành"
    enrollments ||--o{ dat_sessions : "của học viên"
    teacher_profiles |o--o{ dat_sessions : ""
    vehicles |o--o{ dat_sessions : ""
    dat_devices |o--o{ dat_sessions : ""
    practice_sessions |o--o{ dat_sessions : "đối chiếu"
    dat_sessions ||--o{ dat_adjustment_logs : "điều chỉnh"
```

Thông báo:

```mermaid
erDiagram
    notifications ||--o{ notification_recipients : "gửi tới"
    users ||--o{ notification_recipients : "đọc, email"
    users |o--o{ notifications : "người gửi"
```

### 11.4 Ràng buộc viết tay (migration `training_constraints`)

| Ràng buộc | Mục đích |
| --- | --- |
| unique `teacher_assignments(enrollmentId) WHERE endedAt IS NULL` | mỗi học viên một giáo viên đang phụ trách |
| EXCLUDE (extension `btree_gist`) trên `practice_schedules` chưa hủy | giáo viên, xe, học viên không trùng giờ |
| EXCLUDE trên `dat_sessions` đã `VERIFIED` | một khoảng giờ của học viên không tính hai lần |
| trigger chặn UPDATE, DELETE: `dat_raw_records`, `dat_adjustment_logs`, `audit_logs` | dữ liệu gốc và nhật ký bất biến |
| CHECK giờ kết thúc sau giờ bắt đầu; km, giây không âm; `nightSeconds <= durationSeconds` | dữ liệu hợp lệ |
| CHECK `exam_configs`: `0 < passScore <= questionCount`, `criticalCount <= questionCount` | cấu hình đề hợp lệ |

Trigger chặn được code ứng dụng, không chặn được người có quyền chủ database.

### 11.5 Quy tắc ở service (phải có test)

- Học viên chỉ đăng nhập bằng địa chỉ Gmail và mật khẩu (BR09): tạo hoặc đổi email của `STUDENT` phải là `@gmail.com`, lưu chữ thường.
- STUDENT: chỉ truy cập `enrollments` của mình. TEACHER: chỉ `enrollments` có phân công `endedAt IS NULL`; đổi giáo viên thì người cũ mất quyền ngay. Test truy cập chéo ID cho cả hai.
- Giáo viên trong lịch thực hành phải là người đang được phân công.
- Bài được giao (BR04) = bài đã xuất bản của chương thuộc hạng học viên hoặc dùng chung.
- Câu đã có trong bài thi: không sửa nội dung, đáp án; tạo câu mới và tắt câu cũ.
- Chấm thi ở backend; không gửi `isCorrect`, `explanation` trước khi nộp.
- `dat_sessions.source` phải trùng nguồn của job. Nhập tay cũng tạo job (`dat_import_jobs`) và dòng gốc (`dat_raw_records`): Admin nhập tay qua `dat_nhap_tay` mặc định `UNVERIFIED`; **Giáo viên (`TEACHER`) nhập tay qua `teacher_nhap_dat` cho học viên đang phụ trách đã kích hoạt (BR27) lưu thẳng `VERIFIED`** (`teacherId` = hồ sơ GV hiện tại, `verifiedById` = `auth_user_id()`, `verifiedAt = now()`) và cộng ngay vào tiến độ DAT & BR17 (BR12). Giáo viên không có quyền `UPDATE`/`DELETE` trên `dat_raw_records`, `dat_sessions`, `dat_adjustment_logs`; nếu nhập nhầm gửi `teacher_requests` cho Admin xử lý qua `dat_adjustment_logs`.
- Trùng `dedupKey` mà nội dung khác: không ghi đè, báo trong `errors` của job.
- Sửa phiên DAT và ghi `dat_adjustment_logs` trong cùng transaction.
- `dat_raw_records.payload` có thể chứa dữ liệu cá nhân: chỉ ADMIN đọc.

### 11.6 Đã duyệt ngày 09/12/2026

1. Tám trạng thái ở 11.2 và người được chuyển (BR10).
2. Học viên chỉ đăng nhập bằng Gmail, không đăng nhập bằng SĐT (BR09).
3. Mỗi học viên một giáo viên tại một thời điểm (BR11).
4. Mốc DAT tính trên mọi phiên đã xác minh, không tách đường trường và sân tập (BR12).
5. Đề ngẫu nhiên không chia số câu theo chương (BR13).

Số liệu đề thi không seed khi chưa xác minh.

Còn mở: học viên đã cấp bằng (`enrollments.status = LICENSED`) không đăng ký lại được cùng gói, vì hồ sơ cũ vẫn là `ASSIGNED`; khác quy tắc 1 ở mục 8.

## 12. Nhóm A và nhắc nhở (đã duyệt 09/12/2026, migration `group_a_reminders`)

Chỉ thêm, không sửa hay xóa bảng cũ.

- `registrations` thêm: `leadSource`, `nextCallbackAt`, `installment2DueDate` (đều cho phép trống).
- Bảng mới: `student_documents` (checklist giấy tờ, duy nhất theo hồ sơ + loại), `extra_practice_bookings`, `teacher_availabilities`, `exam_sessions`, `exam_registrations`, `incidental_fees`, `reminder_logs` (duy nhất theo loại + targetId + userId).
- Ràng buộc viết tay trong migration: `endsAt > startsAt`, số tiền > 0, điểm mô phỏng 0 đến 10.
- `incidental_fees` tách khỏi `payments` để không lẫn vào số dư học phí; phí phát sinh thu tiền mặt, chưa qua PayOS.
- 4 điều kiện dự thi không lưu cột; tính lại mỗi lần xem, chụp vào `exam_registrations.eligibilitySnapshot` khi duyệt.
- "Ôn câu hay sai" đọc từ `exam_attempt_answers`, không có bảng riêng.
