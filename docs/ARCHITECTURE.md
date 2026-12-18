# Kiến trúc

Hệ thống website và quản lý đào tạo lái xe ô tô Minh Huy (hạng B và C1), chạy trên **Next.js App Router + Supabase**. Nghiệp vụ theo [Minh_Huy_File_Chot_Trien_Khai_v2.md](Minh_Huy_File_Chot_Trien_Khai_v2.md) và [BUSINESS_RULES.md](BUSINESS_RULES.md). Mô tả theo mã nguồn nhánh `feat/supabase-deploy`.

## 1. Tổng thể

```mermaid
flowchart LR
    U["Trình duyệt<br/>Khách và 5 vai trò"]

    subgraph WEB["apps/web: Next.js App Router (dự kiến chạy trên Vercel)"]
        SC["Server Component<br/>layDuLieuXacThuc"]
        API["Route Handler<br/>/api/[...path]"]
        MAP["lib/data/routes.ts<br/>bảng ánh xạ đường dẫn sang Supabase"]
        HEAVY["Route Handler<br/>/api/dat/import<br/>/api/reports/export"]
    end

    subgraph SB["Supabase (Singapore)"]
        AUTH["Auth (GoTrue)<br/>Turnstile + Access Token Hook"]
        PG[("PostgreSQL 17<br/>54 bảng, RLS, RPC, view")]
        EF["8 Edge Functions (Deno)"]
        RT["Realtime publication"]
        CRON["pg_cron + pg_net"]
        VAULT["Vault"]
    end

    PAYOS["PayOS"]
    CF["Cloudflare Turnstile"]
    MAIL["Resend"]

    U -->|HTTPS, cookie phiên| SC
    U -->|fetch /api/*| API
    U -->|widget| CF
    SC --> MAP
    API --> MAP
    API --> HEAVY
    MAP -->|đăng nhập| AUTH
    MAP -->|"PostgREST / RPC, JWT người dùng"| PG
    MAP -->|gọi hàm| EF
    HEAVY -->|"kiểm phiên, rồi service_role"| PG
    AUTH --> PG
    AUTH -->|siteverify| CF
    EF --> PG
    EF -->|siteverify| CF
    EF -->|tạo link, đối soát| PAYOS
    PAYOS -->|webhook có chữ ký| EF
    EF -->|HTTP API| MAIL
    VAULT --> CRON
    CRON -->|POST mỗi giờ| EF
    PG --> RT
```

Nguyên tắc:

- Trình duyệt chỉ gọi địa chỉ của web. Đường dẫn `/api/*` giữ nguyên như bản cũ nên giao diện không phải đổi.
- Mọi truy vấn thông thường chạy bằng **JWT của người xem**, nên RLS quyết định người đó thấy gì.
- `service_role` chỉ dùng ở phía server: Edge Function và hai Route Handler nặng (nhập DAT, xuất báo cáo), sau khi đã kiểm phiên.
- Logic cần nhiều bước trong một transaction nằm trong hàm PostgreSQL (RPC).

### Cấu trúc kho mã

| Thư mục | Nội dung |
| --- | --- |
| `apps/web` | Next.js 16, React 19, TypeScript, Tailwind CSS 4, `@supabase/ssr`, `@supabase/supabase-js`, Recharts |
| `supabase/migrations` | 27 migration SQL: bảng, ràng buộc, RLS, RPC, view công khai, trigger, cron |
| `supabase/functions` | 8 Edge Function và `_shared` |
| `supabase/tests` | Test pgTAP |
| `supabase/seed.sql` | Dữ liệu danh mục, 600 câu, bộ đề, tài khoản `[TEST]` |
| `packages/shared` | Hằng số, kiểu dùng chung |
| `reference/apps-api-nestjs` | Backend cũ, chỉ để đối chiếu, không chạy |

## 2. Lớp web

| Thành phần | Vai trò |
| --- | --- |
| `lib/session.ts` | Server Component đọc dữ liệu qua `chayRoute`; 401 chuyển về `/login`; học viên chưa kích hoạt chuyển về `/student/payments` |
| `lib/send.ts` | Trình duyệt gọi `/api/*`, đổi lỗi thành câu tiếng Việt |
| `lib/api.ts` | Đọc dữ liệu công khai bằng khóa `anon` |
| `app/api/[...path]/route.ts` | Nhận mọi `/api/*`; chuyển hai đường nhập DAT sang Route Handler riêng; đăng xuất luôn xóa cookie phiên |
| `lib/data/routes.ts` | Bảng ánh xạ đường dẫn cũ sang RPC, truy vấn bảng hoặc Edge Function; đổi mã lỗi PostgreSQL thành mã HTTP |

`routes.ts` phục vụ 188/191 endpoint của hệ thống cũ. Ba endpoint còn lại:

| Endpoint | Nơi xử lý |
| --- | --- |
| `POST /api/payments/payos/webhook` | Edge Function `payos-webhook` (PayOS gọi thẳng) |
| `POST /api/admin/dat/imports/preview` | Route Handler `/api/dat/import?step=preview` |
| `POST /api/admin/dat/imports/commit` | Route Handler `/api/dat/import?step=commit` |

## 3. PostgreSQL, Auth và RLS

- 54 bảng ở schema `public` (53 bảng nghiệp vụ và `he_thong_khoa`), tất cả bật RLS. `he_thong_khoa` cố ý không có policy.
- Tài khoản nằm ở `auth.users`. `public.users` giữ khóa số nguyên cho các khóa ngoại và liên kết bằng cột `authId`.
- `custom_access_token_hook` chèn `user_role`, `is_active`, `app_user_id` vào JWT.
- Hàm `auth_role()`, `auth_user_id()` đọc lại bảng `users` ở mỗi lượt gọi: khóa tài khoản có hiệu lực ngay.
- Quyền theo bản ghi: học viên qua `la_hoc_vien_cua` / `la_chu_ghi_danh`; giáo viên qua `la_giao_vien_cua` (phân công còn hiệu lực và học viên đã kích hoạt).
- Kích hoạt học viên (BR27) tính trực tiếp từ tổng giao dịch `PAID` (`ho_so_da_kich_hoat`), không lưu cột trạng thái.
- RPC `SECURITY DEFINER` đặt `search_path = ''` và tự kiểm vai trò.
- Khách đọc dữ liệu công khai chỉ qua RPC `cong_khai_*`; các view `cong_khai_*` chạy `security_invoker` và đã thu quyền của `anon`, `authenticated`.
- `audit_logs`, `dat_raw_records`, `dat_adjustment_logs` chỉ ghi thêm (trigger `forbid_change`).
- Ràng buộc `EXCLUDE USING gist` chặn trùng giờ giáo viên, xe, lớp, học viên và trùng phiên DAT đã xác minh.

## 4. Edge Functions

| Hàm | Người gọi | Kiểm quyền | Việc làm |
| --- | --- | --- | --- |
| `public-admissions` | Khách (`verify_jwt = false`) | Turnstile và ô đồng ý | Tư vấn, đăng ký; mã hóa CCCD |
| `admin-users` | ADMIN | JWT | Tạo, khóa, đặt lại mật khẩu qua Admin API |
| `xem-cccd` | ADMIN, CONSULTANT | JWT | ADMIN xem đủ (ghi audit), CONSULTANT xem dạng che |
| `payos-create-link` | STUDENT, ADMIN, ACCOUNTANT | JWT và RPC | Tính tiền, ghi `PENDING`, tạo link 15 phút |
| `payos-webhook` | PayOS (`verify_jwt = false`) | Chữ ký PayOS | Ghi nhận đã trả |
| `payos-sync` | STUDENT, ADMIN, ACCOUNTANT | JWT và RPC | Hỏi PayOS và đối soát |
| `reminders-cron` | `pg_cron` (`verify_jwt = false`) | Header `x-cron-secret` | Tạo nhắc nhở (BR18) |
| `send-email-resend` | Cron hoặc người dùng (`verify_jwt = false`) | `x-cron-secret` hoặc JWT và vai trò | Gửi email hàng chờ qua Resend |

## 5. Realtime, pg_cron và Vault

- **Realtime:** publication `supabase_realtime` đã thêm `payments`, `notifications`, `notification_recipients`. **Web hiện chưa đăng ký kênh Realtime nào**; trang kết quả thanh toán cập nhật bằng cách gọi `payos-sync` mỗi 5 giây, tối đa khoảng 2 phút.
- **pg_cron:** job `reminders-cron` chạy `0 * * * *` (đầu mỗi giờ), gọi hàm `public.reminders_cron()`. Hàm này đọc URL và khóa trong Vault rồi dùng `pg_net` gọi Edge Function. Chưa nạp Vault thì vẫn tạo thông báo trong web nhưng không gọi gửi email.
- **Vault:** hai mục `reminders_cron_url`, `cron_secret`. Khóa PayOS, khóa mã hóa CCCD, khóa Turnstile, khóa Resend nằm ở Edge Function Secrets, không nằm trong Vault. Khóa mã hóa CCCD còn được đặt ở biến môi trường server của web để ADMIN xuất báo cáo.

## 6. Luồng thanh toán PayOS 2.000đ và mở khóa học viên

Tài khoản demo do `scripts/tao-hoc-vien-demo-payos.mjs` tạo: hồ sơ `APPROVED`, `feeSchedule = [2000, học phí − 2000]`.

```mermaid
sequenceDiagram
    autonumber
    actor HV as Học viên (chờ kích hoạt)
    participant W as Next.js
    participant L as EF payos-create-link
    participant DB as PostgreSQL
    participant P as PayOS
    participant H as EF payos-webhook
    participant S as EF payos-sync

    HV->>W: Đăng nhập (mật khẩu + Turnstile)
    HV->>W: Mở trang học tập
    W->>DB: Kiểm kích hoạt
    DB-->>W: ACCOUNT_PENDING_ACTIVATION
    W-->>HV: Chuyển về /student/payments

    HV->>W: Chọn đóng Đợt 1
    W->>L: registrationId, INSTALLMENT (JWT)
    L->>DB: payos_chuan_bi_lien_ket
    Note over DB: Server tự tính 2.000đ từ feeSchedule,<br/>ghi payments PENDING
    DB-->>L: orderCode, amount
    L->>P: Tạo link (hết hạn 15 phút)
    P-->>L: checkoutUrl
    L->>DB: payos_hoan_tat_lien_ket
    L-->>W: checkoutUrl
    W-->>HV: Mở trang PayOS
    HV->>P: Chuyển khoản 2.000đ

    par Webhook
        P->>H: POST dữ liệu + chữ ký
        H->>H: Kiểm chữ ký (sai thì 400)
        H->>DB: ghi_nhan_da_tra
    and Đối soát khi webhook chưa tới
        P-->>HV: Quay về /student/payments/result
        loop Mỗi 5 giây, tối đa 24 lần
            W->>S: orderCode (JWT)
            S->>P: Hỏi trạng thái
            P-->>S: PAID hoặc chưa
            S->>DB: ghi_nhan_da_tra (khi PAID)
        end
    end

    Note over DB: Idempotent: chỉ đổi PENDING sang PAID một lần,<br/>ghi audit PAYOS_PAID
    HV->>W: Mở lại trang học tập
    W->>DB: ho_so_da_kich_hoat: tổng PAID >= Đợt 1
    DB-->>W: true
    W-->>HV: Mở khóa học tập, thi thử, lịch, DAT
```

Xử lý trường hợp lệch trong `ghi_nhan_da_tra`:

| Trường hợp | Kết quả |
| --- | --- |
| Mã đơn không tồn tại | `UNKNOWN_ORDER`, ghi audit, không đổi gì |
| Số tiền nhận **thiếu** | `AMOUNT_MISMATCH`, ghi audit, không đổi trạng thái |
| Đã `PAID` | `ALREADY_PAID`, không ghi lần hai |
| Link đã `CANCELLED`/`EXPIRED` mà tiền về | `LATE_PAYMENT`: lưu dữ liệu gốc, báo kế toán và admin, không tự cộng học phí |

## 7. ERD nhóm bảng cốt lõi

Chỉ vẽ cột chính. Đầy đủ ở [DATABASE.md](DATABASE.md) và các file migration.

```mermaid
erDiagram
    auth_users |o--o| users : "authId"
    users ||--o| student_profiles : "là học viên"
    users ||--o| teacher_profiles : "là giáo viên"
    license_classes ||--o{ courses : "gồm gói"
    courses ||--o{ fee_installments : "chia đợt"
    courses ||--o{ registrations : "được chọn"
    registrations ||--o{ payments : "đóng tiền"
    registrations ||--o| enrollments : "ghi danh"
    student_profiles ||--o{ enrollments : "theo học"
    classes |o--o{ enrollments : "xếp lớp"
    license_classes ||--o{ classes : "mở lớp"
    enrollments ||--o{ teacher_assignments : "phân công"
    teacher_profiles ||--o{ teacher_assignments : "phụ trách"
    users |o--o{ payments : "ghi thu quầy"
    users |o--o{ audit_logs : "thao tác"

    auth_users {
        uuid id PK
        string email
    }
    users {
        int id PK
        uuid authId UK
        string email
        string name
        enum role
        boolean isActive
    }
    student_profiles {
        int id PK
        int userId FK
    }
    teacher_profiles {
        int id PK
        int userId FK
    }
    license_classes {
        string code PK "B, C1"
        int minAge
    }
    courses {
        int id PK
        string licenseClassCode FK
        enum transmission
        int tuition
    }
    fee_installments {
        int id PK
        int courseId FK
        int order
        int amount
    }
    registrations {
        int id PK
        string code UK
        int courseId FK
        string nationalId "đã mã hóa"
        string nationalIdHash
        intArray feeSchedule "học phí đã chốt"
        enum status
    }
    enrollments {
        int id PK
        int studentId FK
        int registrationId FK
        int classId FK
        enum status
    }
    classes {
        int id PK
        string code
        string licenseClassCode FK
    }
    teacher_assignments {
        int id PK
        int enrollmentId FK
        int teacherId FK
        timestamp endedAt "null = đang phụ trách"
    }
    payments {
        int id PK
        int registrationId FK
        int orderCode UK
        int amount
        enum channel "PAYOS, CASH"
        enum status
        int recordedById FK
        jsonb webhookData
    }
    audit_logs {
        int id PK
        int actorId FK
        string action
        string entity
    }
```

## 8. Triển khai và hiện trạng

| Thành phần | Hiện trạng (18/12/2026) |
| --- | --- |
| Cục bộ (Supabase CLI + Docker) | pgTAP 250/250 (18/12); lint, build, Playwright 44/44 (16/12) |
| Supabase Cloud (Free, Singapore) | Đã có dự án, 27 migration, 8 Edge Function; Secrets, Vault, hook, Turnstile chưa xác minh |
| Vercel | Chưa triển khai |
| PayOS, Resend, Turnstile thật | Chưa thử |

Các bước triển khai: [DEPLOY_CHECKLIST.md](DEPLOY_CHECKLIST.md).
