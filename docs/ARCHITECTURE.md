# Kiến trúc

Theo [Minh_Huy_File_Chot_Trien_Khai_v2.md](Minh_Huy_File_Chot_Trien_Khai_v2.md).

## Tổng thể

```
Trình duyệt → apps/web (Next.js, :3000) → apps/api (NestJS, :3001) → PostgreSQL (Neon)
                                             ↑ webhook        ↑ import / API
                                           PayOS            Nguồn DAT (chưa xác định)
```

Monorepo npm workspaces: `apps/web`, `apps/api`, `packages/shared`. Web chỉ gọi API, không truy cập database. `shared` chỉ chứa hằng số và kiểu.

**Hiện có (09/12/2026):** website công khai gọi 7 API GET `/api/public/*`; đăng nhập, phân quyền, quản lý tài khoản, đọc ghi danh (module `prisma/`, `public/`, `auth/`, `users/`, `enrollments/`); 5 migration, seed. Phần còn lại dưới đây là **dự kiến**; thư mục tạo dần theo [KE-HOACH.md](KE-HOACH.md), không dựng thư mục rỗng.

## Đăng nhập và phân quyền

- JWT + Passport + bcrypt. Vai trò: `ADMIN`, `CONSULTANT`, `ACCOUNTANT`, `TEACHER`, `STUDENT`.
- Token nằm trong cookie HttpOnly, SameSite=Lax. Trình duyệt gọi `/api/*` trên địa chỉ của web, Next.js chuyển tiếp sang API.
- Guard bật toàn cục, route công khai đánh dấu `@Public()`; vai trò khai bằng `@Roles()`.
- Mỗi request đọc lại tài khoản: bị khóa hoặc đã đổi mật khẩu thì 401.
- Quyền theo tài nguyên lọc ngay trong truy vấn: học viên theo tài khoản, giáo viên theo phân công còn hiệu lực.
- Admin tạo tài khoản và đặt lại mật khẩu; không có luồng gửi email mời đặt mật khẩu (BR01). Email chỉ dùng để xác nhận đăng ký.

## Backend `apps/api/src`

| Thư mục | Nội dung | Tuần |
| --- | --- | --- |
| `common/`, `prisma/` | validation, lỗi, log, Swagger, `PrismaService` | 3 |
| `auth/`, `users/`, `roles-permissions/`, `audit-logs/` | đăng nhập, tài khoản, quyền, nhật ký | 3 |
| `public/` (đã có: API đọc cho website); `posts/`, `categories/`, `faqs/`, `settings/` khi làm phần quản trị | dữ liệu website | 4 |
| `admissions/` (đã có: form công khai, tra cứu, quản trị hồ sơ, ghi danh, tạo lớp); `students/` khi làm cổng học viên | tuyển sinh, ghi danh | 5 |
| `learning-content/`, `learning-progress/` | học liệu, tiến độ | 6 |
| `questions/`, `exams/`, `exam-attempts/`, `teachers/`, `teacher-assignments/` | thi thử, giáo viên | 7 |
| `driving-practice/`, `vehicles/` | thực hành | 8 |
| `dat/` (`providers`, `devices`, `imports`, `records`, `sessions`, `reports`) | DAT | 9 |
| `payments/` (kèm `consultants/`, `accountants/` nếu cần), `notifications/`, `reports/` | tài chính, thông báo, báo cáo | 10 |

Mỗi module: module, controller (chỉ HTTP), service (nghiệp vụ, truy vấn Prisma), `dto/`, test. Không thêm lớp repository riêng.

## Frontend `apps/web/src`

```
app/(site)/     /, khoa-hoc/hang-b, khoa-hoc/hang-c1, hoc-phi, lich-khai-giang, quy-dinh-moi,
                dang-ky, tra-cuu, thi-thu, tin-tuc/[slug], hoi-dap, gioi-thieu, lien-he
app/login/      đăng nhập
app/account/    đổi mật khẩu
app/student/    cổng học viên
app/teacher/    cổng giáo viên
app/admin/      quản trị; tư vấn viên và kế toán dùng chung, menu và API giới hạn theo vai trò
components/     public, student, teacher, admin, shared
lib/  hooks/  services/  types/
```

V2 còn vẽ thêm thư mục `consultant/`, `accountant/`; đang chờ xác nhận.

Trang công khai render phía server; các route nằm trong nhóm `(site)` để khu đăng nhập không mang header của website. Khu có đăng nhập không đưa dữ liệu cá nhân vào cache dùng chung (`cache: 'no-store'`).
