# BÁO CÁO ĐỒ ÁN 2

**Đề tài:** Xây dựng hệ thống website và quản lý đào tạo lái xe ô tô cho Trung tâm đào tạo lái xe ô tô Minh Huy (hạng B và C1)

**Trường Đại học Bạc Liêu**

- **Sinh viên thực hiện:** Võ Minh Trên
- **MSSV:** 237480201028
- **Lớp:** 17DCNPM — **Ngành:** Công nghệ phần mềm
- **Giảng viên hướng dẫn:** [ĐIỀN TÊN GVHD]
- **Năm thực hiện:** 2026

> *Ghi chú nguồn dữ liệu:* Báo cáo được đối chiếu theo mã nguồn thực tế trên nhánh `main` (commit `7728516`, kiến trúc **Next.js 16.5.1 App Router + Supabase / PostgreSQL 17.12**), cập nhật ngày 19/12/2026. Các sơ đồ kiến trúc/nghiệp vụ viết bằng Mermaid và được kết xuất sang ảnh PNG độ phân giải cao. Các ảnh chụp màn hình được chụp mới trực tiếp từ hệ thống đang chạy tại `http://localhost:3000` (kết nối dữ liệu Supabase Cloud demo/test).

---

## MỤC LỤC

*(Cập nhật tự động trong Microsoft Word: Bấm chuột phải -> Update Field)*

---

## Chương 1. Tổng quan đề tài

### 1.1 Bối cảnh
Trung tâm đào tạo lái xe ô tô Minh Huy (địa chỉ: 20B/8 Khóm 21, Phường Bạc Liêu, Tỉnh Cà Mau) hoạt động trong lĩnh vực tuyển sinh, dạy kèm lý thuyết/thực hành và liên kết đào tạo với Trường lái xe. Theo quy tắc nghiệp vụ BR19, trung tâm **không tổ chức kỳ thi sát hạch chính thức**; hệ thống tập trung quản lý toàn bộ quá trình học tập, rèn luyện và tiến độ DAT để học viên đủ tự tin dự thi, sau đó bàn giao danh sách sang Trường.

Trước khi số hóa, quy trình tuyển sinh, theo dõi học phí 2 đợt, xếp lịch tập lái, tổng hợp số km/giờ DAT và nhắc lịch được thực hiện rời rạc, dễ sai lệch số liệu và gây khó khăn cho học viên trong việc tự theo dõi tiến độ.

### 1.2 Phạm vi đề tài
- **Hạng đào tạo:** Chỉ tập trung vào **hạng B** (số tự động, số sàn) và **hạng C1** (chỉ số sàn theo BR23). Không triển khai hạng A1, A.
- **Các phân hệ trong phạm vi:**
  - Website công khai (khóa học, học phí, lịch khai giảng, tin tức, hỏi đáp, tra cứu hồ sơ, thi thử công khai).
  - Quản lý tuyển sinh, hồ sơ và ghi danh.
  - Cổng học viên (học lý thuyết, ôn 600 câu, thi thử theo bộ đề, lịch học, tiến độ DAT, học phí & hóa đơn PDF).
  - Cổng giáo viên (quản lý học viên phụ trách, lịch dạy/lịch rảnh, ghi nhận buổi học, nhập DAT thủ công & nhập hàng loạt bằng Excel, xuất báo cáo Excel).
  - Khu vực quản trị, tư vấn viên và kế toán (phân quyền chặt theo vai trò).
  - Thanh toán học phí theo đợt (PayOS trực tuyến & thu tại quầy), đối soát, xuất hóa đơn/biên lai PDF.
  - Thông báo, nhắc nhở tự động và báo cáo thống kê.
- **Ngoài phạm vi:** Hạng A1/A, hệ thống cabin mô phỏng độc lập, chức năng quên mật khẩu tự động (BR25 — Admin cấp lại), tổ chức thi sát hạch chính thức.
- **Dữ liệu DAT:** Không phụ thuộc cứng vào API hay thiết bị GPS của một nhà cung cấp cụ thể; hỗ trợ nhập tay có kiểm soát và nhập hàng loạt từ file Excel/CSV, luôn lưu giữ dữ liệu gốc và ghi rõ nguồn.

### 1.3 Mục tiêu
1. Số hóa khép kín quy trình từ tiếp nhận tư vấn, duyệt hồ sơ, thu học phí đến bàn giao danh sách dự thi.
2. Đảm bảo phân quyền chặt chẽ ở tầng cơ sở dữ liệu (Row Level Security): học viên chỉ xem dữ liệu của mình, giáo viên chỉ thao tác trên học viên đang phụ trách.
3. Bảo vệ dữ liệu cá nhân nhạy cảm (mã hóa CCCD bằng AES-256-GCM, kiểm tra trùng bằng HMAC-SHA256, chỉ Admin được xem đầy đủ có ghi nhật ký kiểm toán).
4. Tích hợp thanh toán học phí trực tuyến qua PayOS (VietQR), quản lý đóng 2 đợt, tự động mở khóa tài khoản khi đóng đủ Đợt 1 và xuất hóa đơn PDF tiếng Việt chuẩn.
5. Hỗ trợ học viên tự ôn luyện bộ 600 câu hỏi, thi thử theo ma trận đề chuẩn và theo dõi lộ trình trực quan.

### 1.4 Đối tượng sử dụng
Hệ thống phục vụ **Khách** (chưa đăng nhập) và **5 vai trò có tài khoản**: Quản trị viên (`ADMIN`), Tư vấn viên (`CONSULTANT`), Kế toán (`ACCOUNTANT`), Giáo viên (`TEACHER`) và Học viên (`STUDENT`).

**Hình 1.** [CHÈN ẢNH THỰC TẾ: Trang chủ website công khai `/`]

---

## Chương 2. Phân tích và đặc tả yêu cầu

### 2.1 Năm vai trò người dùng
Hệ thống chốt đúng **5 vai trò** (không có `STAFF` hay `Giáo vụ`), mỗi vai trò chọn đúng cổng tương ứng tại trang `/login`:

| Vai trò (Enum) | Tên hiển thị | Quyền hạn và phạm vi chính |
| --- | --- | --- |
| `ADMIN` | Quản trị | Toàn quyền hệ thống: tài khoản, hồ sơ, lớp học, học liệu, 600 câu hỏi, lịch học, DAT, học phí, tin tức/FAQ, báo cáo, nhật ký kiểm toán. **Duy nhất** xem CCCD đầy đủ (BR24) và đặt lại mật khẩu. |
| `CONSULTANT` | Tư vấn viên | Tiếp nhận đăng ký, tư vấn, chuyển trạng thái hồ sơ tuyển sinh; thấy CCCD dạng che (`079200******`); **không** xem học phí. |
| `ACCOUNTANT` | Kế toán | Quản lý học phí, Đợt 1/Đợt 2, thu tiền tại quầy, giao dịch PayOS, phí phát sinh, công nợ, xuất hóa đơn PDF; **không** xem CCCD và ngày sinh. |
| `TEACHER` | Giáo viên | Chỉ thao tác trên học viên đang được phân công (và đã kích hoạt): theo dõi lý thuyết/thi thử, xác nhận lịch, ghi nhận buổi học, nhập DAT thủ công hoặc hàng loạt bằng Excel, xuất Excel học viên/DAT, gửi yêu cầu điều chỉnh. |
| `STUDENT` | Học viên | Chỉ xem dữ liệu của chính mình: học lý thuyết, ôn câu hỏi, thi thử theo bộ đề, xem lịch học, tiến độ DAT, đặt giờ sa hình tập thêm, thanh toán học phí & tải hóa đơn PDF. |

**Khách (chưa đăng nhập):** Xem website công khai, gửi yêu cầu tư vấn/đăng ký khóa học (có Cloudflare Turnstile), tra cứu hồ sơ bằng mã + SĐT và thi thử không lưu lịch sử.

### 2.2 Danh sách Use Case chính

| Nhóm chức năng | Use Case tiêu biểu | Tác nhân |
| --- | --- | --- |
| Website công khai | Xem khóa học B/C1, học phí, khai giảng, tin tức, hỏi đáp; thi thử công khai; tra cứu hồ sơ | Khách |
| Tuyển sinh & Ghi danh | Đăng ký khóa học có Turnstile; tư vấn; chuyển 8 trạng thái hồ sơ; duyệt, ghi danh, xếp lớp | Khách, `CONSULTANT`, `ADMIN` |
| Tài khoản & Bảo mật | Đăng nhập chọn đúng 5 vai trò; Admin tạo tài khoản, khóa/mở khóa, đặt lại mật khẩu; đổi mật khẩu | 5 vai trò, `ADMIN` |
| Cổng học viên | Dashboard tiến độ; học lý thuyết; ôn 600 câu & câu hay sai; thi thử theo bộ đề; xem lịch học & DAT; đặt giờ tập thêm; đóng học phí & xuất hóa đơn PDF | `STUDENT` |
| Cổng giáo viên | Dashboard giảng dạy; danh sách học viên phụ trách; lịch dạy/lịch rảnh; ghi nhận buổi học; nhập DAT thủ công & hàng loạt bằng Excel; xuất Excel học viên & DAT; gửi yêu cầu Admin | `TEACHER` |
| Quản trị hệ thống | Quản lý người dùng, lớp, đợt khai giảng, học liệu, 600 câu & bộ đề, xe, lịch lý thuyết/thực hành, DAT, nội dung CMS, báo cáo, nhật ký thao tác | `ADMIN` |
| Tài chính & Thanh toán | Tạo link VietQR PayOS; webhook & đối soát tự động; thu quầy Đợt 1/Đợt 2/đóng lẻ; hủy phiếu có lý do; xuất hóa đơn PDF từng đợt & tổng hợp | `STUDENT`, `ACCOUNTANT`, `ADMIN` |
| Điều kiện dự thi & Nhắc nhở | Kiểm tra 4 điều kiện dự thi (BR17) lập danh sách bàn giao Trường; nhắc lịch thực hành trước 24h & hạn Đợt 2 trước 10 ngày/3 ngày (BR18) | `ADMIN`, Hệ thống (`pg_cron`) |

**Hình 2. Sơ đồ Use Case tổng quát**

```mermaid
flowchart LR
    K((Khách))
    HV((Học viên))
    GV((Giáo viên))
    TV((Tư vấn viên))
    KT((Kế toán))
    AD((Quản trị))
    subgraph HT[Hệ thống Đào tạo Lái xe Minh Huy]
        UC1([Xem web, đăng ký, tra cứu])
        UC2([Thi thử 600 câu])
        UC3([Học lý thuyết, lịch, tiến độ DAT])
        UC4([Thanh toán học phí & tải hóa đơn PDF])
        UC5([Ghi nhận buổi học, nhập/xuất Excel DAT])
        UC6([Tư vấn & xử lý hồ sơ tuyển sinh])
        UC7([Thu quầy, đối soát, công nợ, hóa đơn PDF])
        UC8([Quản trị toàn hệ thống, báo cáo, audit log])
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

### 2.3 Các quy tắc nghiệp vụ cốt lõi (BR01–BR28)
- **Tài khoản & Đăng nhập (BR01, BR09, BR25):** Admin cấp tài khoản và mật khẩu ban đầu sau khi duyệt hồ sơ; học viên đăng nhập bằng Gmail; không làm quên mật khẩu tự động (Admin đặt lại).
- **Học phí & Thanh toán theo đợt (BR06, BR16, BR26):** Hạng B: **16.500.000đ** (chia 2 đợt 50%: 8.250.000đ/đợt); Hạng C1 (chỉ số sàn — BR23): **18.500.000đ** (chia 2 đợt 50%: 9.250.000đ/đợt), kèm 1 giờ chạy sa hình. Hồ sơ đã đăng ký giữ nguyên giá đã chốt (`registrations.feeSchedule`). Giờ tập sa hình thêm: **500.000đ/giờ**.
- **Kích hoạt tài khoản & Thu tại quầy (BR27, BR28):** Học viên sau khi được duyệt ở trạng thái *chờ kích hoạt*, chỉ xem và đóng học phí; các chức năng học tập, thi thử, lịch, DAT tự động mở khóa khi tổng tiền `PAID ≥ Đợt 1` (tính động từ giao dịch, không lưu cờ cứng). Thu quầy hỗ trợ đóng lẻ nhiều lần, hủy phiếu bắt buộc lý do và ghi `audit_logs`.
- **Tiến độ lý thuyết & Thi thử (BR04, BR14, BR20, BR21):** Bộ 600 câu dùng chung B và C1; Hạng B gồm 20 bộ đề (30 câu / 20 phút / đạt ≥ 27), Hạng C1 gồm 18 bộ đề (35 câu / 22 phút / đạt ≥ 32), mỗi đề đúng 1 câu điểm liệt (sai điểm liệt là không đạt).
- **Mốc DAT & Cộng dồn (BR07, BR08, BR12):** Mốc tối thiểu lưu trong database: **B số tự động** (710 km / 12 giờ), **B số sàn** (810 km / 20 giờ), **C1 số sàn** (825 km / 24 giờ), tất cả bắt buộc có giờ chạy ban đêm. Cộng mọi phiên `VERIFIED` (bao gồm phiên giáo viên nhập tay hoặc nhập Excel hàng loạt), luôn hiển thị rõ nguồn.
- **Điều kiện dự thi & Bảo mật CCCD (BR17, BR24):** Đủ 4 điều kiện (lý thuyết ≥ 70% bài học & thi thử đạt, DAT đủ, mô phỏng ≥ 5.0, đóng đủ 100% học phí) kèm giáo viên xác nhận đủ tay lái mới bàn giao sang Trường. Chỉ `ADMIN` xem CCCD đầy đủ (mỗi lần xem ghi `audit_logs`).

### 2.4 Yêu cầu phi chức năng
- **Bảo mật:** 100% bảng trong schema `public` (54/54 bảng) bật Row Level Security (RLS); CCCD mã hóa AES-256-GCM và tìm trùng bằng HMAC-SHA256; xác thực qua Supabase Auth + Cloudflare Turnstile; `audit_logs`, `dat_raw_records`, `dat_adjustment_logs` bất biến (trigger chặn sửa/xóa).
- **Toàn vẹn dữ liệu:** Nghiệp vụ nhiều bước chạy trong transaction PostgreSQL (RPC); ràng buộc `EXCLUDE USING gist` chặn trùng giờ giáo viên, xe, lớp, học viên và chống trùng khung giờ phiên DAT đã xác minh.
- **Giao diện & Trải nghiệm:** Tiếng Việt chuẩn, responsive từ 390px đến 1440px, xuất file Excel (`.xlsx`) và hóa đơn PDF hỗ trợ đầy đủ tiếng Việt UTF-8 không lỗi font.

---

## Chương 3. Thiết kế hệ thống

### 3.1 Công nghệ sử dụng
| Lớp hệ thống | Công nghệ áp dụng |
| --- | --- |
| Frontend & Server Web | Next.js 16.5.1 (App Router), React 19.3.1, TypeScript 5, Tailwind CSS 4.3.3, Lucide React 1.94.0, Recharts 3.11.3 |
| Cơ sở dữ liệu & Nghiệp vụ | Supabase (PostgreSQL 17.12), 54 bảng bật RLS, 28 enum, 29 file migration SQL, RPC (PL/pgSQL), View bảo mật (`security_invoker`) |
| Xác thực & Phân quyền | Supabase Auth, `@supabase/ssr` 0.12.7, `@supabase/supabase-js` 2.120.1, Custom Access Token Hook (`user_role`, `is_active`, `app_user_id`) |
| Xử lý phía Server | 8 Supabase Edge Functions (Deno) + Next.js Route Handlers (nhập/xuất Excel, xuất hóa đơn PDF bằng `pdfkit` 0.21.0 + font Roboto) |
| Tác vụ nền & Dịch vụ ngoài | `pg_cron` + `pg_net` + Vault; PayOS (VietQR), Cloudflare Turnstile, Resend |
| Kiểm thử | pgTAP (DB/RLS/IDOR), Playwright 1.65.2 (E2E trình duyệt), ESLint 10, TypeScript 5 |

### 3.2 Kiến trúc tổng thể

**Hình 3. Sơ đồ kiến trúc tổng thể hệ thống**

```mermaid
flowchart LR
    U[Trình duyệt<br/>Khách & 5 vai trò] -->|Trang & /api/*| N[Next.js 16 App Router]
    N -->|Auth + JWT| A[Supabase Auth]
    N -->|PostgREST & RPC| DB[(PostgreSQL 17<br/>54 bảng + RLS)]
    N -->|Gọi hàm| E[8 Edge Functions]
    N -->|Excel DAT & Hóa đơn PDF| DB
    E --> DB
    E <-->|Link & Webhook| P[PayOS]
    E -->|Email| R[Resend]
    C[pg_cron + Vault] -->|Mỗi giờ| E
    U --> T[Cloudflare Turnstile]
    A -->|Verify| T
    E -->|Verify| T
```

- Trình duyệt chỉ giao tiếp với tên miền web; lớp `/api/[...path]` ánh xạ 174 endpoint qua `/api/[...path]` + 6 Route Handlers chuyên biệt (tổng 180 endpoint Next.js) qua bảng `lib/data/routes.ts` sang RPC/PostgREST/Edge Function.
- Các tác vụ xử lý file nặng chạy tại Next.js Route Handlers chuyên biệt (`/api/dat/template`, `/api/dat/bulk-import`, `/api/export/excel`, `/api/payments/invoice`) sau khi kiểm tra phiên và phân quyền chặt chẽ.

### 3.3 Thiết kế cơ sở dữ liệu
Hệ thống gồm **54 bảng** (53 bảng nghiệp vụ + `he_thong_khoa`), **28 enum**, triển khai qua **29 file migration SQL** trong `supabase/migrations/` (toàn bộ 29/29 đã đồng bộ lên Supabase Cloud):
- **Danh mục & Khóa học:** `license_classes`, `courses`, `fee_installments`, `intakes`, `dat_requirements`.
- **Tuyển sinh & Tài khoản:** `registrations`, `registration_logs`, `consultations`, `users` (liên kết `auth.users` qua `authId`), `student_profiles`, `teacher_profiles`.
- **Đào tạo & Thi thử:** `classes`, `enrollments`, `teacher_assignments`, `learning_modules`, `lessons`, `learning_resources`, `student_lesson_progress`, `questions`, `answers`, `question_license_classes`, `exam_configs`, `exam_papers`, `exam_paper_questions`, `exam_attempts`, `exam_attempt_answers`.
- **Thực hành & DAT:** `vehicles`, `practice_schedules`, `practice_sessions`, `practice_evaluations`, `theory_schedules`, `teacher_availabilities`, `extra_practice_bookings`, `dat_providers`, `dat_devices`, `dat_import_jobs`, `dat_raw_records`, `dat_sessions`, `dat_adjustment_logs`, `teacher_requests`.
- **Tài chính & Vận hành:** `payments`, `incidental_fees`, `exam_sessions`, `exam_registrations`, `student_documents`, `posts`, `categories`, `faqs`, `settings`, `notifications`, `notification_recipients`, `reminder_logs`, `audit_logs`.

**Hình 4. Sơ đồ ERD nhóm bảng cốt lõi**

```mermaid
erDiagram
    users ||--o| student_profiles : "hồ sơ HV"
    users ||--o| teacher_profiles : "hồ sơ GV"
    courses ||--o{ fee_installments : "chia 2 đợt"
    courses ||--o{ registrations : "đăng ký"
    registrations ||--o{ payments : "thanh toán"
    registrations ||--o| enrollments : "ghi danh"
    student_profiles ||--o{ enrollments : "theo học"
    classes |o--o{ enrollments : "xếp lớp"
    enrollments ||--o{ teacher_assignments : "phân công GV"
    teacher_profiles ||--o{ teacher_assignments : "phụ trách"
    enrollments ||--o{ dat_sessions : "phiên DAT"
    users |o--o{ audit_logs : "nhật ký"
```

### 3.4 Luồng thanh toán PayOS, mở khóa tài khoản và xuất hóa đơn PDF
1. Học viên chờ kích hoạt đăng nhập được chuyển hướng về `/student/payments`, hiển thị rõ **Đợt 1**, **Đợt 2**, số tiền đã đóng và còn nợ.
2. Khi chọn đóng Đợt 1 (hoặc đóng đủ), Edge Function `payos-create-link` gọi RPC tính số tiền phía server từ `feeSchedule`, ghi bản ghi `payments` (`PENDING`) rồi tạo link VietQR (hạn 15 phút).
3. Khi học viên chuyển khoản, `payos-webhook` xác thực chữ ký HMAC và gọi `ghi_nhan_da_tra` (idempotent — chống cộng trùng); đồng thời trang kết quả gọi `payos-sync` mỗi 5 giây để đối soát dự phòng.
4. Ngay khi tổng `PAID ≥ Đợt 1`, tài khoản tự động mở khóa toàn bộ tính năng học tập (BR27).
5. Với mọi giao dịch `PAID` (PayOS hoặc thu quầy Đợt 1/Đợt 2), học viên, kế toán và Admin có thể bấm **Xuất hóa đơn PDF** (`/api/payments/invoice`) cho từng đợt riêng hoặc biên lai tổng hợp; PDF nhúng font tĩnh **Roboto Regular/Bold** và tự động đọc số tiền thành chữ tiếng Việt.

**Hình 5. Sơ đồ tuần tự thanh toán PayOS và mở khóa tài khoản**

```mermaid
sequenceDiagram
    autonumber
    actor HV as Học viên
    participant W as Next.js Web
    participant L as EF payos-create-link
    participant DB as PostgreSQL (RLS/RPC)
    participant P as PayOS
    participant H as EF payos-webhook
    HV->>W: Chọn đóng Đợt 1
    W->>L: registrationId, INSTALLMENT
    L->>DB: Tính tiền từ feeSchedule, ghi PENDING
    L->>P: Tạo link VietQR (15 phút)
    P-->>HV: Hiển thị mã QR
    HV->>P: Chuyển khoản
    P->>H: Webhook có chữ ký
    H->>DB: ghi_nhan_da_tra (PENDING -> PAID)
    HV->>W: Mở trang học tập / Tải hóa đơn PDF
    W->>DB: ho_so_da_kich_hoat = true
    W-->>HV: Mở khóa học tập & xuất biên lai PDF
```

---

## Chương 4. Cài đặt và kiểm thử

### 4.1 Các phân hệ và tính năng đã hoàn thiện
- **Website công khai & Nội dung:** Trang chủ (đã cân chỉnh header vừa khung `max-w-7xl` trên `1024px`, `1280px`, `1440px`), chi tiết khóa học B/C1, học phí, lịch khai giảng, đăng ký/tư vấn, tra cứu hồ sơ, thi thử công khai, cùng **2 chuyên mục**, **5 bài Tin tức đã xuất bản** và **10 câu Hỏi đáp (FAQ)** trên Supabase Cloud.
- **Trang đăng nhập 5 vai trò (`/login`):** Tách rõ 5 lựa chọn (`Học viên`, `Giáo viên`, `Tư vấn viên`, `Kế toán`, `Quản trị`) theo lưới cân bằng `3+2` bằng nhau (`126×44px` trên desktop, `136×44px` trên mobile) và căn giữa đối xứng; kiểm tra khớp vai trò thực tế, chọn sai cổng tự hủy phiên tạm.
- **Nâng cấp giao diện (UI/UX) Học viên & Giáo viên:** Thiết kế lại theo phong cách SaaS hiện đại (nền `slate-50`, hệ thống Card viền mảnh, Sidebar phân nhóm kèm icon `lucide-react`, Topbar sticky, KPI Cards, lưới 2 cột và Empty State trực quan).
- **Nhập DAT hàng loạt bằng Excel & Xuất Excel:**
  - Tại `/teacher/dat` và khu vực Admin: tải file mẫu `.xlsx`, upload file `.xlsx`/`.csv`, bảng xem trước (Preview) báo rõ dòng hợp lệ/trùng/lỗi theo từng dòng, xác nhận bulk insert thẳng `VERIFIED` và tự xếp khung giờ tránh đè ràng buộc GiST.
  - Xuất file `.xlsx` chuẩn UTF-8 thông qua nút `NutTaiFile` (`fetch` + `Blob`, báo lỗi rõ khi `401`/`403`/lỗi mạng) cho **Danh sách học viên** và **Tiến độ DAT học viên**.
- **Quản lý học phí Đợt 1/Đợt 2 & Hóa đơn PDF:** Hiển thị tách bạch Đợt 1, Đợt 2, số tiền còn nợ, hỗ trợ thu quầy chọn đợt và xuất hóa đơn PDF tiếng Việt (đọc số tiền bằng chữ).
- **Dữ liệu triển khai trên Supabase Cloud (`ykcgyjchlwgnujrquyau`):**
  - 600 câu hỏi lý thuyết, 38 bộ đề (20 đề B + 18 đề C1).
  - 2 chuyên mục, 5 bài Tin tức đã xuất bản, 10 câu Hỏi đáp (FAQ).
  - 52 tài khoản demo thực tế (Khóa 231, 232, 234): **4 Giáo viên**, **48 Học viên** đã kích hoạt BR27, **48 phiên DAT `VERIFIED`** (trong đó 5 học viên đạt 100% mốc DAT).
  - 8 Edge Functions trạng thái `ACTIVE` (v8).

### 4.2 Minh họa giao diện hệ thống
- **Hình 6.** [CHÈN ẢNH THỰC TẾ: Trang đăng nhập `/login` với 5 vai trò]
- **Hình 7.** [CHÈN ẢNH THỰC TẾ: Form đăng ký khóa học `/dang-ky`]
- **Hình 8.** [CHÈN ẢNH THỰC TẾ: Dashboard học viên `/student/dashboard` giao diện mới]
- **Hình 9.** [CHÈN ẢNH THỰC TẾ: Trang thi thử và lộ trình bộ đề `/student/exams`]
- **Hình 10.** [CHÈN ẢNH THỰC TẾ: Trang học phí học viên `/student/payments` (Đợt 1, Đợt 2, nút Xuất hóa đơn PDF)]
- **Hình 11.** [CHÈN ẢNH THỰC TẾ: Dashboard giáo viên `/teacher/dashboard` giao diện mới]
- **Hình 12.** [CHÈN ẢNH THỰC TẾ: Trang Tiến độ DAT giáo viên `/teacher/dat` (Nhập DAT Excel hàng loạt & Xuất Excel)]
- **Hình 13.** [CHÈN ẢNH THỰC TẾ: Quản trị hồ sơ tuyển sinh `/admin/registrations`]
- **Hình 14.** [CHÈN ẢNH THỰC TẾ: Báo cáo quản trị `/admin/reports`]

### 4.3 Kết quả kiểm thử
| Hạng mục kiểm thử | Công cụ / Lệnh | Kết quả |
| --- | --- | --- |
| Kiểm thử cơ sở dữ liệu, RLS & IDOR | `npx supabase test db` (pgTAP, 6 file) | **280/280 đạt** (54/54 bảng bật RLS, chặn truy cập chéo ID, kiểm đủ RPC `teacher_nhap_dat`) |
| Kiểm thử E2E trình duyệt | `./scripts/chay-e2e.sh` (Playwright) | **45/45 đạt** (trang công khai, đăng nhập 5 vai trò, kích hoạt BR27/BR28, lộ trình bộ đề, giáo viên nhập DAT) |
| Kiểm thử hàm đọc số tiền tiếng Việt | Kiểm thử đơn vị (Unit test) `docSoTienVnd()` | **Đạt** (kiểm tra các mốc số tiền chẵn/lẻ) |
| Kiểm thử phân quyền API & tải Excel | Auth guard + bấm nút thực tế trên trình duyệt | **Đạt** (trả `401` khi chưa đăng nhập; tải thành công `.xlsx` học viên, tiến độ DAT và file mẫu khi đăng nhập GV) |
| Kiểm tra tĩnh (ESLint) | `npm run lint -w web` | **0 lỗi, 0 cảnh báo** (đã sửa `prefer-const` và thay 10 link tải bằng `NutTaiFile`) |
| Kiểm tra TypeScript & Build sản phẩm | `npm run build -w web` (Turbopack) | **0 lỗi TypeScript**, build thành công **95/95 trang** |

### 4.4 Trung thực dữ liệu và ảnh minh họa
- Các ảnh chụp minh họa không gian/xe trên trang công khai lấy từ nguồn ảnh kho miễn phí Pexels (ghi rõ trong `ANH_MINH_HOA.md`), không phải ảnh thật của trung tâm.
- Các số liệu quảng bá mẫu trên trang chủ (`apps/web/src/lib/demo.ts`) tự động ẩn trên môi trường production trừ khi bật biến môi trường demo.

---

## Chương 5. Kết luận và hướng phát triển

### 5.1 Kết quả đạt được
Hệ thống website và quản lý đào tạo lái xe ô tô Minh Huy đã hoàn thiện trọn vẹn quy trình nghiệp vụ cho hạng B và C1 trên nền tảng **Next.js 16.5.1 + Supabase (PostgreSQL 17.12)**, đáp ứng đầy đủ 5 vai trò với cơ chế bảo mật RLS trên 54 bảng, 29 file migration đồng bộ Cloud, 8 Edge Functions `ACTIVE`, bộ 600 câu hỏi (38 bộ đề), nội dung Tin tức/FAQ đầy đủ, thanh toán PayOS theo đợt kèm xuất hóa đơn PDF tiếng Việt, nhập/xuất Excel dữ liệu DAT và vượt qua toàn bộ bộ kiểm thử tự động (280/280 test pgTAP, 45/45 test Playwright, ESLint 0 lỗi, 95/95 trang build sạch).

### 5.2 Hạn chế
- Chưa triển khai web lên tên miền chính thức trên Vercel; mới vận hành demo cục bộ kết nối Supabase Cloud.
- Chưa tích hợp trực tiếp API/GPS từ nhà cung cấp thiết bị DAT cụ thể (hiện vận hành bằng nhập tay và import Excel/CSV).
- Một số nội dung pháp lý chi tiết (thời hạn bảo lưu khi thi lại, tỷ lệ giờ xe tự động cho hạng B số sàn) cần đối chiếu văn bản quy phạm khi đưa vào vận hành thực tế.
- Web chưa đăng ký kênh Supabase Realtime cho chuông thông báo trực tiếp (hiện cập nhật khi tải lại trang hoặc đối soát định kỳ).

### 5.3 Hướng phát triển
1. Triển khai chính thức lên Vercel kết nối Supabase gói Pro, cấu hình đầy đủ tên miền, Turnstile thật, Resend thật và Webhook PayOS thật.
2. Tích hợp bộ chuyển đổi (adapter) tự động đồng bộ dữ liệu từ nhà cung cấp thiết bị DAT khi trung tâm chốt đối tác.
3. Bổ sung điểm danh lý thuyết theo từng buổi học, bảng biên nhận độc lập (`payment_receipts`) và luồng chuyển lớp cho học viên.
4. Đăng ký Supabase Realtime cho thông báo tức thời và cập nhật trạng thái thanh toán theo thời gian thực.

---

## Tài liệu tham khảo
1. Tài liệu dự án: `ARCHITECTURE.md`, `BUSINESS_RULES.md`, `DATABASE.md`, `DEPLOY_CHECKLIST.md`, `ANH_MINH_HOA.md`.
2. Next.js Documentation (App Router & Route Handlers) — https://nextjs.org/docs
3. Supabase Documentation (PostgreSQL, Row Level Security, Auth, Edge Functions) — https://supabase.com/docs
4. PayOS API Documentation — https://payos.vn/docs
5. Cloudflare Turnstile Documentation — https://developers.cloudflare.com/turnstile/
