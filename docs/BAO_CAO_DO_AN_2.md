# BÁO CÁO ĐỒ ÁN 2

**Đề tài:** Xây dựng hệ thống website và quản lý đào tạo lái xe ô tô cho Trung tâm đào tạo lái xe ô tô Minh Huy (hạng B và C1)

**Trường Đại học Bạc Liêu**

Sinh viên thực hiện: **Võ Minh Trên**  ·  MSSV: **237480201028**  ·  Lớp: **17DCNPM**  ·  Ngành: **Công nghệ phần mềm**

Giảng viên hướng dẫn: [ĐIỀN TÊN GVHD]  ·  Năm 2026

> Cập nhật theo kiến trúc Next.js + Supabase (nhánh `feat/supabase-deploy`). Số liệu kiểm thử lấy từ lượt chạy cục bộ: pgTAP ngày 18/12/2026; Playwright, lint, build ngày 16/12/2026. Sơ đồ viết bằng Mermaid (kết xuất thành hình trước khi đưa sang Word). Chỗ đánh dấu `[CHÈN ẢNH THỰC TẾ: ...]` phải chụp từ bản đang chạy bằng dữ liệu `[TEST]`, không dùng dữ liệu học viên thật. Nội dung pháp luật chưa đối chiếu văn bản gốc được ghi **CHỜ XÁC MINH**.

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

**Hình 1.** [CHÈN ẢNH THỰC TẾ: trang chủ công khai `/`, chụp toàn màn hình máy tính]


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
| Cổng học viên (ST) | Dashboard; tra cứu câu hỏi, top 50 câu hay sai, biển báo, mẹo ghi nhớ; xem khóa học; học bài, bấm "Đã học xong"; luyện câu hỏi, câu hay sai; thi thử và lộ trình theo bộ đề; lịch học (thực hành và lý thuyết); tiến độ DAT; đặt giờ sa hình tập thêm; nộp giấy tờ; xem học phí, thanh toán; thông báo | STUDENT |
| Cổng giáo viên (TE) | Xem học viên được giao; xác nhận lịch; ghi nhận buổi thực hành và nhận xét; gửi yêu cầu điều chỉnh DAT; xem lịch lý thuyết | TEACHER |
| Quản trị (AD) | Quản lý người dùng, lớp, đợt khai giảng, học liệu, câu hỏi, bộ đề, xe, lịch thực hành, lịch lý thuyết, DAT, học phí và đợt đóng, nội dung website, báo cáo, nhật ký | ADMIN |
| Thanh toán | Tạo link PayOS; webhook; ghi nhận tiền mặt; đối soát; công nợ; biên nhận | STUDENT, ACCOUNTANT, ADMIN |
| Thi thử | Đề ngẫu nhiên, đề theo bộ; chấm điểm; xem lại; điểm liệt | STUDENT, Khách |
| DAT | Import file, nhập tay, đối chiếu, xác minh, điều chỉnh có nhật ký, tính tiến độ | ADMIN, TEACHER |
| Điều kiện dự thi (BR17) | Kiểm tra bốn điều kiện, danh sách bàn giao sang Trường | ADMIN |
| Nhắc nhở (BR18) | Nhắc lịch thực hành trong 24 giờ; nhắc học phí đợt 2 trước 10 ngày và 3 ngày | Hệ thống |

**Sơ đồ Use Case tổng quát**

```mermaid
flowchart LR
    K((Khách))
    HV((Học viên))
    GV((Giáo viên))
    TV((Tư vấn))
    KT((Kế toán))
    AD((Admin))
    subgraph HT[Hệ thống Minh Huy]
        UC1([Xem website, đăng ký, tra cứu])
        UC2([Thi thử])
        UC3([Học, xem lịch và tiến độ])
        UC4([Đóng học phí])
        UC5([Ghi nhận thực hành, theo dõi học viên])
        UC6([Tư vấn, xử lý hồ sơ])
        UC7([Thu quầy, đối soát, công nợ])
        UC8([Quản trị, DAT, báo cáo, nhật ký])
    end
    K --- UC1
    K --- UC2
    HV --- UC2
    HV --- UC3
    HV --- UC4
    GV --- UC5
    TV --- UC6
    KT --- UC7
    AD --- UC6
    AD --- UC7
    AD --- UC8
```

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

- **Bảo mật:** mọi bảng ở schema `public` bật Row Level Security (RLS); CCCD mã hóa AES-256-GCM, tìm trùng bằng HMAC-SHA256; đăng nhập qua Supabase Auth có Cloudflare Turnstile; khóa `service_role`, khóa PayOS chỉ ở phía server; `audit_logs`, `dat_raw_records`, `dat_adjustment_logs` chỉ ghi thêm (trigger chặn sửa, xóa).
- **Toàn vẹn dữ liệu:** nghiệp vụ nhiều bước (thanh toán, thu quầy, đổi trạng thái, sửa học phí) nằm trong hàm PostgreSQL nên chạy trong một transaction; ràng buộc `EXCLUDE` chặn trùng giờ giáo viên, xe, lớp, học viên và ghi trùng DAT đã xác minh.
- **Hiệu năng:** ảnh AVIF/WebP, Next.js `cacheComponents` và tải trước một phần trang. Dữ liệu công khai hiện đọc trực tiếp mỗi lần xem (không còn bộ nhớ đệm 60 giây của bản cũ). Chưa đo trên máy chủ thật.
- **Giao diện:** tiếng Việt, dùng được từ 390 px đến 1440 px; hiệu ứng chỉ bằng CSS và tắt khi máy bật giảm chuyển động.
- **Chất lượng:** build, lint, test pgTAP và Playwright.
- **Triển khai:** Vercel (web) và Supabase Free vùng Singapore (database, Auth, Edge Functions). Đã tạo dự án Supabase Cloud; web chưa triển khai. Gói Free chỉ dùng demo, không chứa dữ liệu học viên thật.

### 2.5 Phân quyền theo từng bản ghi

Quyền được kiểm ở cơ sở dữ liệu, không chỉ ẩn menu ở web.

- Web gọi database bằng JWT của người xem, nên policy RLS áp dụng cho từng dòng.
- Hàm trợ giúp đọc lại bảng `users` ở mỗi lượt gọi: tài khoản bị khóa mất quyền ngay.
- Học viên chỉ thấy hồ sơ, ghi danh của mình; giáo viên chỉ thấy học viên đang được phân công và đã kích hoạt.
- RPC `SECURITY DEFINER` tự kiểm vai trò ở đầu hàm và đặt `search_path = ''`.
- RLS chỉ lọc dòng chứ không trả lỗi, nên một số GET quản trị (danh sách tài khoản, lịch) kiểm thêm vai trò và trả 403.
- Có test pgTAP truy cập chéo ID cho học viên, giáo viên và nhân viên.

---

## Chương 3. Thiết kế hệ thống

Chi tiết kỹ thuật: [ARCHITECTURE.md](ARCHITECTURE.md).

### 3.1 Công nghệ và lý do chọn

| Lớp | Công nghệ |
| --- | --- |
| Giao diện và server web | Next.js 16 App Router, React 19, TypeScript, Tailwind CSS 4, Recharts |
| Dữ liệu | Supabase: PostgreSQL 17, RLS, RPC (PL/pgSQL), view |
| Xác thực | Supabase Auth, `@supabase/ssr`, Custom Access Token Hook |
| Xử lý phía server | Edge Functions (Deno), Next.js Route Handlers |
| Tác vụ nền | `pg_cron`, `pg_net`, Vault |
| Dịch vụ ngoài | PayOS (`@payos/node`), Cloudflare Turnstile, Resend |
| Kiểm thử | pgTAP, Playwright |

Chuyển sang Supabase giúp không phải vận hành một máy chủ API riêng, đưa phân quyền xuống sát dữ liệu bằng RLS và dùng sẵn Auth, lịch chạy nền. Đổi lại, nghiệp vụ nằm trong SQL nên cần test cơ sở dữ liệu kỹ, và gói Free có giới hạn. Giao diện được giữ nguyên, chỉ thay lớp truy cập dữ liệu.

### 3.2 Kiến trúc tổng thể

```mermaid
flowchart LR
    U[Trình duyệt] -->|trang và /api| N[Next.js App Router<br/>Vercel]
    N -->|JWT người dùng| A[Supabase Auth]
    N -->|PostgREST và RPC| DB[(PostgreSQL + RLS)]
    N -->|gọi hàm| E[Edge Functions]
    N -->|"nhập DAT, xuất báo cáo (service_role)"| DB
    E --> DB
    E --> P[PayOS]
    P -->|webhook| E
    E --> R[Resend]
    C[pg_cron + Vault] -->|mỗi giờ| E
    U --> T[Cloudflare Turnstile]
    E -->|kiểm token| T
    A -->|kiểm token| T
```

Trình duyệt chỉ gọi địa chỉ web. `/api/[...path]` tra bảng ánh xạ `lib/data/routes.ts` để gọi RPC, bảng hoặc Edge Function. Bảng này phục vụ **188/191 endpoint** của hệ thống cũ; ba endpoint còn lại là webhook PayOS (Edge Function) và hai bước nhập DAT (Route Handler).

### 3.3 Phân rã thành phần

| Thành phần | Nội dung |
| --- | --- |
| `apps/web/src/app/(site)`, `thi-thu` | Website công khai, thi thử |
| `app/login`, `app/account` | Đăng nhập, đổi mật khẩu |
| `app/student`, `app/teacher`, `app/admin` | Ba cổng theo vai trò (tư vấn viên, kế toán dùng chung `admin` với menu giới hạn) |
| `app/api` | Route `/api/[...path]`, `/api/dat/import`, `/api/reports/export` |
| `supabase/functions` | `public-admissions`, `admin-users`, `xem-cccd`, `payos-create-link`, `payos-webhook`, `payos-sync`, `reminders-cron`, `send-email-resend` |
| `supabase/migrations` | 27 migration: lược đồ, RLS, RPC theo nhóm nghiệp vụ |

```mermaid
flowchart TD
    W[apps/web] --> M[lib/data/routes.ts]
    M --> R[RPC theo nghiệp vụ:<br/>tuyển sinh, học và thi, thanh toán,<br/>học viên, vận hành, kỳ thi, CMS, báo cáo]
    M --> F[8 Edge Functions]
    R --> T[(54 bảng có RLS)]
    F --> T
```

### 3.4 Thiết kế cơ sở dữ liệu

**54 bảng** ở schema `public` (53 bảng nghiệp vụ và `he_thong_khoa`), **28 enum**, 27 migration. Lược đồ giữ nguyên tên bảng và cột của hệ thống cũ.

| Nhóm | Bảng chính |
| --- | --- |
| Danh mục và khóa học | `license_classes`, `courses`, `fee_installments`, `intakes`, `dat_requirements` |
| Tuyển sinh | `registrations` (8 trạng thái, `feeSchedule`), `registration_logs`, `consultations` |
| Tài khoản | `users` (`role`, `isActive`, `authId`), `student_profiles`, `teacher_profiles` |
| Đào tạo | `classes`, `enrollments`, `teacher_assignments`, `learning_modules`, `lessons`, `learning_resources`, `student_lesson_progress` |
| Thi thử | `questions`, `answers`, `question_license_classes`, `exam_configs`, `exam_papers`, `exam_paper_questions`, `exam_attempts`, `exam_attempt_answers` |
| Thực hành | `vehicles`, `practice_schedules`, `practice_sessions`, `practice_evaluations`, `theory_schedules`, `teacher_availabilities`, `extra_practice_bookings` |
| DAT | `dat_providers`, `dat_devices`, `dat_import_jobs`, `dat_raw_records`, `dat_sessions`, `dat_adjustment_logs`, `teacher_requests` |
| Tài chính | `payments`, `incidental_fees` |
| Thi sát hạch (do Trường tổ chức) | `exam_sessions`, `exam_registrations`, `student_documents` |
| Nội dung và vận hành | `posts`, `categories`, `faqs`, `settings`, `notifications`, `notification_recipients`, `reminder_logs`, `audit_logs` |

Điểm thiết kế: khóa tài khoản thay vì xóa; hồ sơ giữ giá học phí đã chốt; trạng thái kích hoạt tính từ giao dịch chứ không lưu cột; nhật ký chỉ ghi thêm; mốc DAT lưu trong database.

```mermaid
erDiagram
    users ||--o| student_profiles : "là học viên"
    users ||--o| teacher_profiles : "là giáo viên"
    courses ||--o{ fee_installments : "chia đợt"
    courses ||--o{ registrations : "được chọn"
    registrations ||--o{ payments : "đóng tiền"
    registrations ||--o| enrollments : "ghi danh"
    student_profiles ||--o{ enrollments : "theo học"
    classes |o--o{ enrollments : "xếp lớp"
    enrollments ||--o{ teacher_assignments : "phân công"
    teacher_profiles ||--o{ teacher_assignments : "phụ trách"
    users |o--o{ audit_logs : "thao tác"
    users {
        int id PK
        uuid authId UK
        enum role
        boolean isActive
    }
    registrations {
        int id PK
        string code UK
        int courseId FK
        intArray feeSchedule
        enum status
    }
    payments {
        int id PK
        int registrationId FK
        int orderCode UK
        int amount
        enum channel
        enum status
    }
    enrollments {
        int id PK
        int studentId FK
        int registrationId FK
        enum status
    }
```

### 3.5 Luồng thanh toán PayOS và mở khóa học viên

1. Học viên mới được duyệt ở trạng thái chờ kích hoạt: trang học tập chuyển về trang học phí.
2. Học viên chọn đợt; `payos-create-link` gọi RPC để **server tự tính số tiền** từ `feeSchedule` và ghi `payments` ở `PENDING` trước, rồi mới gọi PayOS. Link hết hạn sau 15 phút, còn hạn thì dùng lại.
3. PayOS gọi `payos-webhook`: hàm kiểm chữ ký (sai thì 400) rồi gọi `ghi_nhan_da_tra`.
4. Nếu webhook chưa tới, trang kết quả gọi `payos-sync` mỗi 5 giây (tối đa khoảng 2 phút) để hỏi PayOS.
5. `ghi_nhan_da_tra` là nơi duy nhất ghi nhận tiền PayOS: chỉ ghi một lần; thiếu tiền hoặc mã lạ thì không đổi trạng thái và ghi nhật ký; tiền về cho link đã đóng thì báo kế toán, không tự cộng.
6. Khi tổng tiền `PAID` đạt Đợt 1, các chức năng học tập tự mở.

```mermaid
sequenceDiagram
    autonumber
    actor HV as Học viên
    participant W as Next.js
    participant L as payos-create-link
    participant DB as PostgreSQL
    participant P as PayOS
    participant H as payos-webhook
    HV->>W: Đăng nhập, mở trang học phí
    HV->>W: Đóng Đợt 1
    W->>L: registrationId, INSTALLMENT
    L->>DB: Tính tiền (2.000đ), ghi PENDING
    L->>P: Tạo link
    P-->>L: checkoutUrl
    L-->>W: checkoutUrl
    HV->>P: Thanh toán
    P->>H: Webhook có chữ ký
    H->>DB: ghi_nhan_da_tra
    Note over DB: PENDING thành PAID một lần duy nhất
    HV->>W: Mở trang học tập
    W->>DB: Tổng PAID >= Đợt 1?
    DB-->>W: Đúng
    W-->>HV: Mở khóa học tập
```

Ngoài PayOS, kế toán hoặc Admin ghi thu quầy (tiền mặt hoặc chuyển khoản, đóng lẻ nhiều lần) qua RPC `thu_quay`, hàm khóa dòng hồ sơ để không thu vượt công nợ; hủy phiếu bắt buộc lý do. Biên nhận `BN-<orderCode>` dựng từ giao dịch đã thanh toán.

Demo dùng tài khoản có Đợt 1 = 2.000đ. Phần ghi nhận đã có test pgTAP; **chưa gọi PayOS thật**.

### 3.6 Bảo mật: Auth, RLS, Turnstile, dữ liệu cá nhân

**Xác thực**

- Supabase Auth giữ mật khẩu (băm bcrypt); hệ thống không tự lưu mật khẩu. Tắt tự đăng ký (`enable_signup = false`), Admin cấp tài khoản.
- Phiên nằm trong cookie do `@supabase/ssr` quản lý, `SameSite=Lax`. Theo cấu hình mặc định của thư viện, cookie này **không phải HttpOnly** (khác bản cũ dùng JWT HttpOnly), nên mã JavaScript trên trang đọc được; cần tránh XSS và cân nhắc siết cấu hình cookie.
- Đăng nhập chọn sai cổng vai trò thì phiên bị hủy. Đổi mật khẩu phải nhập mật khẩu hiện tại và đăng xuất các phiên khác.
- Khóa tài khoản: chặn ở Auth, xóa phiên và đặt `isActive = false`.

**Row Level Security**

| Đối tượng | Được thấy |
| --- | --- |
| Khách | Chỉ dữ liệu công khai qua RPC `cong_khai_*` (không đọc thẳng view) |
| `STUDENT` | Dữ liệu của chính mình; phần học tập chỉ khi đã kích hoạt |
| `TEACHER` | Học viên đang được phân công và đã kích hoạt |
| `CONSULTANT` | Tuyển sinh; CCCD dạng che; không xem học phí |
| `ACCOUNTANT` | Học phí, giao dịch; không xem CCCD |
| `ADMIN` | Toàn quyền; xem CCCD đủ có ghi nhật ký |

Toàn bộ 54 bảng bật RLS. Các thao tác ghi quan trọng đi qua RPC `SECURITY DEFINER` có kiểm vai trò. Hàm ghi nhận tiền (`ghi_nhan_da_tra`) chỉ cấp cho `service_role`.

**Cloudflare Turnstile**

| Nơi gắn | Nơi kiểm token |
| --- | --- |
| Đăng nhập `/login` | Supabase Auth |
| Đổi mật khẩu `/account/password` | Supabase Auth |
| Đăng ký khóa học, tư vấn | Edge Function `public-admissions` |

Khóa bí mật chỉ ở phía server. Với form công khai, thiếu khóa khi `ENVIRONMENT=production` thì đóng form. Kiểm thử cục bộ dùng khóa thử của Cloudflare; chưa thử với khóa và tên miền thật.

**Dữ liệu cá nhân**

- CCCD mã hóa AES-256-GCM, tìm trùng bằng HMAC-SHA256; khóa nằm ở secrets phía server.
- Form đăng ký bắt buộc đồng ý xử lý dữ liệu; email không chứa CCCD, ngày sinh, địa chỉ.
- File CSV xuất ra được vô hiệu hóa công thức.

**Rà soát bằng Supabase Security Advisor.** Ngày 16/12/2026 có 9 lỗi `security_definer_view` ở các view `cong_khai_*`; migration ngày 18/12/2026 chuyển các view sang `security_invoker` và thu quyền đọc trực tiếp, đã áp lên đám mây và hết lỗi này. 10 hàm `SECURITY DEFINER` mà khách gọi được là cố ý (trang công khai, thi thử, đăng nhập) nên cảnh báo vẫn còn. Nhóm hàm mà người đăng nhập gọi được (151 hàm, theo số đo 16/12) chưa rà hết.

[CHÈN ẢNH THỰC TẾ: trang `/login` có ô Cloudflare Turnstile]

[CHÈN ẢNH THỰC TẾ: Supabase Dashboard, danh sách bảng cho thấy RLS đã bật (che mã dự án)]

---

## Chương 4. Cài đặt và kiểm thử

### 4.1 Các phân hệ đã hoàn thiện

| Giai đoạn | Nội dung |
| --- | --- |
| Hệ thống gốc (đến 15/12/2026) | Website, tuyển sinh, 5 vai trò, học liệu, 600 câu và thi thử, giáo viên, thực hành, DAT, học phí, PayOS, CMS, báo cáo, lịch lý thuyết |
| Nền móng Supabase | Chuyển lược đồ sang migration SQL, seed, bật RLS |
| Auth và phân quyền | Supabase Auth 5 vai trò, Access Token Hook, policy RLS, view công khai |
| Nghiệp vụ | RPC và Edge Function cho tuyển sinh, học, thi thử, thanh toán, vận hành, nhắc nhở; bảng ánh xạ `routes.ts` |
| Kiểm định | Turnstile, đối chiếu kết quả với hệ thống cũ, vá quyền GET, Playwright trên Supabase cục bộ |
| Đám mây | Tạo dự án Supabase Singapore, đẩy 27 migration và 8 Edge Function; web chưa triển khai |

Dữ liệu thi thử: **600 câu hỏi** dùng chung cho hai hạng, **20 bộ đề hạng B** (mỗi đề 30 câu), **18 bộ đề hạng C1** (mỗi đề 35 câu), mỗi đề đúng một câu điểm liệt.

**Hình 2.** [CHÈN ẢNH THỰC TẾ: form đăng ký khóa học `/dang-ky` có ô đồng ý dữ liệu và Turnstile]

**Hình 3.** [CHÈN ẢNH THỰC TẾ: `/admin/registrations`, danh sách hồ sơ và thao tác chuyển trạng thái, CCCD đang che]

**Hình 4.** [CHÈN ẢNH THỰC TẾ: `/student/dashboard` của học viên đã kích hoạt]

**Hình 5.** [CHÈN ẢNH THỰC TẾ: `/student/theory`, tra cứu câu hỏi]

**Hình 6.** [CHÈN ẢNH THỰC TẾ: phòng thi thử đang hiện một câu hỏi có hình]

**Hình 7.** [CHÈN ẢNH THỰC TẾ: màn hình kết quả thi thử sau khi nộp bài]

**Hình 8.** [CHÈN ẢNH THỰC TẾ: lộ trình thi theo bộ đề của học viên]

**Hình 9.** [CHÈN ẢNH THỰC TẾ: `/teacher/dashboard`]

**Hình 10.** [CHÈN ẢNH THỰC TẾ: `/teacher/students`, học viên được phân công]

**Hình 11.** [CHÈN ẢNH THỰC TẾ: `/student/schedule`, lịch học]

**Hình 12.** [CHÈN ẢNH THỰC TẾ: `/student/driving-practice`, theo dõi thực hành]

**Hình 13.** [CHÈN ẢNH THỰC TẾ: `/teacher/schedule`, lịch dạy]

**Hình 14.** [CHÈN ẢNH THỰC TẾ: `/teacher/dat`, theo dõi DAT]

**Hình 15.** [CHÈN ẢNH THỰC TẾ: `/admin/dat/imports`, bước xem trước file CSV hoặc XLSX]

**Hình 16.** [CHÈN ẢNH THỰC TẾ: `/student/payments` của học viên chờ kích hoạt, Đợt 1 = 2.000đ]

**Hình 17.** [CHÈN ẢNH THỰC TẾ: trang thanh toán PayOS và trang `/student/payments/result` sau khi trả, chỉ chụp sau khi đã thử PayOS thật]

**Hình 18.** [CHÈN ẢNH THỰC TẾ: `/admin/reports`, dashboard báo cáo]

**Hình 19.** [CHÈN ẢNH THỰC TẾ: `/admin/audit-logs`, nhật ký có thao tác thanh toán]

### 4.2 Kết quả kiểm thử (cục bộ, 16 và 18/12/2026)

| Hạng mục | Lệnh | Kết quả |
| --- | --- | --- |
| Test cơ sở dữ liệu | `npx supabase test db` (pgTAP) | **250/250** đạt (18/12) |
| Test trình duyệt | `./scripts/chay-e2e.sh` (Playwright, Chromium, bản build) | **44/44** đạt trong một lượt, 1 worker |
| Lint | `npm run lint` | Đạt |
| Build | `npm run build` | Đạt |

**Nhóm test pgTAP**

| File | Kiểm gì |
| --- | --- |
| `01_schema_and_rls_enabled.sql` | Lược đồ, mọi bảng bật RLS |
| `02_idor_student_teacher.sql` | Học viên, giáo viên không đọc, ghi được dữ liệu người khác |
| `03_idor_staff_roles.sql` | Giới hạn của tư vấn viên, kế toán, admin |
| `04_business_rules_and_payos.sql` | Quy tắc nghiệp vụ và ghi nhận PayOS |
| `rang_buoc.sql` | Ràng buộc, trigger, số bảng |

**44 test Playwright**

| File | Số test | Kiểm gì |
| --- | --- | --- |
| `smoke.spec.ts` | 17 | Trang công khai trên di động, số liệu học phí, thi thử khách |
| `auth.spec.ts` | 7 | Đăng nhập, đăng xuất, chặn theo vai trò |
| `phan-quyen-get.spec.ts` | 5 | GET quản trị bị chặn với vai trò không phải Admin |
| `test-hoc-vien-giao-vien.spec.ts` | 5 | Luồng học viên và giáo viên |
| `admissions.spec.ts` | 4 | Đăng ký, tra cứu, lọc hồ sơ |
| `kich-hoat-hoc-vien.spec.ts` | 3 | BR27, BR28: chờ kích hoạt, thu quầy, mở khóa |
| `chup-anh-bao-cao-con-lai.spec.ts` | 2 | Mở các trang dùng cho ảnh báo cáo |
| `lo-trinh-bo-de.spec.ts` | 1 | Lộ trình bộ đề |

[CHÈN ẢNH THỰC TẾ: terminal chạy `npx supabase test db`, thấy tổng 250 test đạt]

[CHÈN ẢNH THỰC TẾ: terminal chạy `./scripts/chay-e2e.sh`, thấy 44 passed]

Ngoài test tự động, kết quả JSON của hệ thống mới đã được đối chiếu với hệ thống cũ (135 lời gọi đọc và 42 bước ghi), các sai lệch phát hiện đã vá.

**Chưa kiểm tra:** PayOS thật, email Resend thật, Turnstile khóa thật, `pg_cron` gọi Edge Function trên đám mây, nhập DAT và xuất Excel bằng nút trên giao diện, hiệu năng máy chủ thật.

### 4.3 Dữ liệu mẫu và trung thực số liệu

Bản demo hiển thị số liệu, giáo viên, đánh giá **mẫu** ở `apps/web/src/lib/demo.ts` (không có thật). Bản production tự ẩn trừ khi đặt `NEXT_PUBLIC_DEMO=1`. Dữ liệu seed và tài khoản thử ghi rõ `[TEST]`. Ảnh minh họa lấy từ nguồn miễn phí, không phải ảnh thật của trung tâm.

---

## Chương 5. Kết luận và hướng phát triển

### 5.1 Kết quả đạt được

Hệ thống phục vụ quy trình từ đăng ký tư vấn đến bàn giao hồ sơ dự thi cho hạng B và C1 với 5 vai trò, chạy trên Next.js và Supabase: phân quyền bằng RLS trên 54 bảng, 188/191 endpoint cũ qua một bảng ánh xạ, 8 Edge Function, thanh toán PayOS chống ghi trùng, 600 câu với 20 đề B và 18 đề C1; 250 test pgTAP và 44 test Playwright đạt ở môi trường cục bộ.

### 5.2 Hạn chế

- Web chưa triển khai; chưa thử PayOS, Resend, Turnstile thật.
- Cookie phiên không phải HttpOnly.
- Chưa rà hết các hàm `SECURITY DEFINER` mà người đăng nhập gọi được (mục 3.6).
- Web chưa đăng ký Realtime: chuông thông báo cần tải lại trang; trạng thái thanh toán dựa vào đối soát định kỳ.
- Gói Supabase Free có giới hạn, dự án có thể tạm dừng khi lâu không truy cập.
- Dữ liệu DAT chưa có nhà cung cấp thật.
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

- `docs/Minh_Huy_File_Chot_Trien_Khai_v2.md`, `docs/BUSINESS_RULES.md`, `docs/SRS.md`, `docs/DATABASE.md`, `docs/ARCHITECTURE.md`, `docs/PROGRESS.md`, `docs/DEPLOY_CHECKLIST.md`, `supabase/migrations/`.
- Tài liệu của Next.js, Supabase, PostgreSQL, pgTAP, Playwright, PayOS, Cloudflare Turnstile, Resend: **[ĐIỀN đường dẫn và ngày truy cập]**.
