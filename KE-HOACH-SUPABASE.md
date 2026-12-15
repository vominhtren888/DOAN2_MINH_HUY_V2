# Kế hoạch dựng lại hệ thống Minh Huy trên Supabase (dự án mới)

Mục tiêu: giữ nguyên **toàn bộ giao diện** (`apps/web`, 85 trang, 5 vai trò) và **toàn bộ nghiệp vụ đã chốt**; mọi phần Supabase thay được thì thay, bỏ backend NestJS và Prisma.

Nguồn nghiệp vụ không đổi: [docs/Minh_Huy_File_Chot_Trien_Khai_v2.md](docs/Minh_Huy_File_Chot_Trien_Khai_v2.md) (V2), [docs/BUSINESS_RULES.md](docs/BUSINESS_RULES.md) (BR01 đến BR28), [docs/KE-HOACH.md](docs/KE-HOACH.md). Thư mục này là bản sao để mang sang dự án mới; code nguồn nằm ở repo gốc (xem mục 9).

Trạng thái: giai đoạn 0 và 1 đã làm ở nhánh `feat/supabase-nen-mong` (xem [docs/PROGRESS.md](docs/PROGRESS.md)); các giai đoạn sau là kế hoạch. Mọi chỗ ghi "cần thử" là chưa kiểm chứng.

## 1. Quyết định kiến trúc

| Hiện tại | Dự án mới |
| --- | --- |
| Next.js gọi NestJS qua `/api/*` (rewrite) | Next.js gọi Supabase: đọc bằng RPC/view dưới RLS với JWT của người dùng, ghi bằng RPC, bên thứ ba bằng Edge Function |
| NestJS + Prisma 6 + PostgreSQL | **Bỏ cả hai.** Schema là SQL migration của Supabase CLI; kiểu TypeScript sinh bằng `supabase gen types` |
| JWT tự làm + bcrypt + Passport, cookie `mh_token` | Supabase Auth (email + mật khẩu), phiên qua `@supabase/ssr` |
| Phân quyền kiểm ở NestJS theo từng bản ghi | **RLS** của Postgres theo từng bản ghi |

Nguyên tắc để giữ giao diện: trong `apps/web`, chỉ thay lớp truy cập dữ liệu (`lib/session.ts`, `lib/send.ts`, `lib/api.ts`, rewrite trong `next.config.ts`). Giữ nguyên **tên hàm và dạng JSON trả về** (`layDuLieuXacThuc<T>(path)`, `call`, `send`) để các trang, component không phải sửa. Bảng ánh xạ `path -> hàm Supabase` nằm một chỗ (`lib/data/routes.ts`).

Không dùng service-role key ở trình duyệt. Chỉ dùng trong Edge Function và code chạy server.

## 2. Bảng thay thế theo phần

| Phần hiện có (module `apps/api/src`) | Cách làm trên Supabase | Mức rủi ro |
| --- | --- | --- |
| PostgreSQL + 53 model, 11 migration | `supabase/migrations/*.sql` (chuyển từ `reference/migrations`); enum, ràng buộc, `check-constraints.mjs` thành `CHECK` trong SQL | Thấp |
| `xac-thuc`, `nguoi-dung` (đăng nhập, 5 vai trò, khóa tài khoản, Admin tạo/đặt lại mật khẩu) | Supabase Auth; vai trò đặt vào claim `user_role` bằng **Custom Access Token Hook**; khóa tài khoản = `ban` user; Admin tạo/đặt lại mật khẩu bằng Edge Function dùng Admin API (BR01, BR25) | Trung bình |
| Đăng nhập chọn vai trò, chỉ Gmail cho học viên (BR09) | Kiểm tra vai trò sau khi đăng nhập (giữ hành vi "sai vai trò báo lỗi"); Gmail kiểm bằng `CHECK` + trigger | Thấp |
| Giới hạn đăng nhập, Turnstile | Rate limit và CAPTCHA (Cloudflare Turnstile) có sẵn trong Supabase Auth; form công khai (đăng ký, tư vấn) kiểm Turnstile trong Edge Function | Thấp |
| Kiểm quyền theo bản ghi (giáo viên chỉ thấy học viên được phân công, học viên chỉ thấy của mình) | **RLS** cho mọi bảng; hàm `auth_role()`, `la_giao_vien_cua(enrollment_id)`, `la_hoc_vien_cua(registration_id)` | **Cao** (phần dễ sai nhất) |
| Khóa học tập khi chưa đóng đủ Đợt 1 (BR28), cache 15 giây | Hàm SQL `da_kich_hoat(user_id)` dùng trong policy của bảng học tập; **không còn cache**, mở khóa tức thì. Web cần cờ riêng để chuyển về `/student/payments` (RLS chỉ trả rỗng, không trả mã `ACCOUNT_PENDING_ACTIVATION`): RPC `trang_thai_kich_hoat()` gọi ở layout | Trung bình |
| `tuyen-sinh`, `ghi-danh` (đăng ký, tra cứu, đổi trạng thái, 8 trạng thái hồ sơ) | RPC (`security definer`) + trigger ghi `registration_logs`; đăng ký công khai qua Edge Function (Turnstile, đồng ý xử lý dữ liệu, chống trùng bằng hash CCCD) | Trung bình |
| CCCD mã hóa AES-256-GCM, chỉ ADMIN xem đủ, mỗi lần xem ghi audit (BR24) | Giữ AES-256-GCM trong Edge Function, khóa trong Supabase secrets, để dữ liệu cũ chuyển sang không phải giải mã lại. Thu hồi quyền `select` cột CCCD của `authenticated`; Admin xem qua RPC ghi `audit_logs` | Trung bình |
| `hoc-vien`, `noi-dung` (bài học, tiến độ, tin tức, FAQ, thiết lập) | Đọc bằng view/RPC + RLS; bài viết, FAQ, thiết lập công khai cho `anon` đọc | Thấp |
| `de-thi`, `ky-thi` (thi thử, chọn câu ngẫu nhiên, chấm, điều kiện dự thi BR17, Đậu/Thi lại BR22) | RPC PL/pgSQL: `bat_dau_thi`, `nop_bai` (chấm ở server, không gửi đáp án đúng xuống trình duyệt); khách thi thử không lưu lịch sử | Trung bình |
| `thanh-toan` (PayOS, ghi nhận thu quầy, đợt đóng, hủy phiếu) | Xem mục 4 | **Cao** |
| `thuc-hanh-lai-xe`, `xe`, `giao-vien`, `lich-ly-thuyet` (lịch, buổi học, điểm danh, nhận xét, yêu cầu điều chỉnh) | RPC + RLS; kiểm trùng lịch bằng ràng buộc `EXCLUDE` (btree_gist) thay cho kiểm trong code | Trung bình |
| `dat` (nhập Excel/CSV, giữ dữ liệu gốc, điều chỉnh có nhật ký) | Edge Function đọc file (thư viện xlsx); dữ liệu gốc `dat_raw_records` bất biến (trigger chặn sửa); điều chỉnh qua RPC ghi `dat_adjustment_logs`. File upload lớn: cần thử giới hạn thời gian của Edge Function | **Cao** |
| `bao-cao`, `nhat-ky` (dashboard, báo cáo, audit) | View/RPC trong SQL; audit bằng trigger thay cho hàm `ghiNhatKy` | Thấp |
| `thong-bao` (trong hệ thống) + `mail.ts` (email) | Bảng `notifications` + **Realtime** (hiện thông báo ngay); email qua Edge Function + dịch vụ gửi thư (Resend hoặc SMTP) | Thấp |
| `nhac-nho` (`@nestjs/schedule`: nhắc lịch 24 giờ, nhắc đợt 2 trước 10 và 3 ngày, BR18) | `pg_cron` gọi Edge Function; bảng `reminder_logs` giữ nguyên để mỗi nhắc chỉ gửi một lần | Thấp |
| `cong-khai` (khóa học, học phí, lịch, tin tức, FAQ, tra cứu) | View công khai cho `anon`; riêng tra cứu hồ sơ dùng RPC có giới hạn (không lộ dữ liệu cá nhân) | Thấp |
| Lưu file (ảnh bài viết, tài nguyên học) | Hiện chỉ lưu URL (`imageUrl`, `url`). Nếu cần upload: Supabase Storage; giấy tờ học viên là dữ liệu cá nhân nên bucket **riêng tư** | Thấp |
| Tự cập nhật màn hình sau khi trả tiền (vòng lặp 5 giây) | Realtime trên bảng `payments` (có RLS) và vẫn giữ đối soát chủ động làm dự phòng | Thấp |

**Phần Supabase không thay được:** giao diện Next.js; nghiệp vụ và dữ liệu mẫu (vẫn phải viết lại thành SQL/Edge Function); nội dung pháp luật còn **CHỜ XÁC MINH**; nhà cung cấp DAT (chưa chốt); tài khoản PayOS và khóa.

## 3. Vai trò và RLS (năm vai trò, không thêm bớt)

`ADMIN`, `CONSULTANT`, `ACCOUNTANT`, `TEACHER`, `STUDENT`. Không dùng `STAFF`.

- Vai trò lưu ở `public.profiles(user_id, role, is_active)`; claim `user_role` lấy từ bảng này qua access-token hook. Đổi vai trò hoặc khóa tài khoản: thu hồi phiên.
- Mỗi bảng bật RLS và **không có policy mặc định cho `anon`**, trừ các view công khai.
- Quy tắc tối thiểu: học viên chỉ thấy bản ghi gắn với `enrollment` của mình; giáo viên chỉ thấy học viên đang được phân công (`teacher_assignments` còn hiệu lực); Kế toán thấy học phí, không thấy CCCD đủ; Tư vấn thấy hồ sơ tuyển sinh, không thấy học phí chi tiết (theo bảng quyền trong V2).
- **Test truy cập chéo ID bằng pgTAP** cho từng bảng và từng RPC (học viên A đọc, ghi, gọi RPC bằng ID của học viên B đều bị chặn). Đây là điều kiện nghiệm thu giai đoạn phân quyền; hiện repo có 364 test API và bộ IDOR, phải viết lại tương đương.
- RPC `security definer` phải đặt `search_path = ''`, tự kiểm vai trò ở đầu hàm, và không tin tham số `user_id` từ client.

## 4. Thanh toán PayOS trên Supabase

Giữ nguyên quy tắc PayOS của dự án gốc ([docs/BUSINESS_RULES.md](docs/BUSINESS_RULES.md) BR26 đến BR28, [docs/PROGRESS.md](docs/PROGRESS.md) phần 9A) và các điểm đã rút ra:

1. **Một hàm SQL duy nhất** `ghi_nhan_da_tra(order_code, so_tien_nhan, tham_chieu, thoi_gian, du_lieu_goc, nguon)` làm việc ghi nhận: một transaction, `UPDATE ... WHERE status <> 'PAID'` (idempotent), từ chối nếu số tiền nhận thấp hơn số cần thu, ghi `audit_logs`. Webhook và đối soát cùng gọi hàm này nên không cộng hai lần.
2. **Edge Function `payos-webhook`** (đặt `verify_jwt = false` vì PayOS không có JWT): kiểm chữ ký bằng `payos.webhooks.verify`, sai thì 400; payload thử của trang quản trị PayOS (đơn không tồn tại) phải trả **200** và không đổi gì. Không bỏ qua cứng `orderCode = 123`, vì mã đơn lấy từ sequence nên đơn thật có thể trùng.
3. **Edge Function `payos-sync`** (cần JWT): học viên chỉ đối soát đơn của mình (đơn người khác trả 403), Admin và Kế toán đối soát được mọi đơn; hỏi PayOS bằng `paymentRequests.get(orderCode)`; chỉ khi `PAID` và đủ tiền mới gọi `ghi_nhan_da_tra`.
4. **Edge Function `payos-create-link`**: số tiền do server tính từ `registrations.fee_schedule`, không nhận từ client; ghi `PENDING` trước rồi mới gọi PayOS; link sống 15 phút, còn hạn thì dùng lại.
5. Ghi nhận thu quầy và hủy phiếu: RPC, isolation `SERIALIZABLE` (hoặc khóa dòng `SELECT ... FOR UPDATE` trên hồ sơ) để hai người ghi cùng lúc thì một lần bị từ chối.
6. Khóa PayOS chỉ nằm trong **Supabase secrets** của Edge Function, không bao giờ vào web hay Git.
7. Webhook có địa chỉ công khai sẵn (`https://<ref>.supabase.co/functions/v1/payos-webhook`) nên không cần ngrok khi chạy thật. Trên máy dev (`supabase start`) vẫn cần tunnel hoặc dùng đối soát chủ động.
8. Cần thử: `@payos/node` chạy trong Deno qua `npm:` specifier; nếu lỗi thì tự ký và kiểm chữ ký HMAC-SHA256 theo tài liệu PayOS.

Mức tiền tối thiểu PayOS là 2.000đ; API Admin sửa học phí (BR26) hiện cho phép mỗi đợt từ 1.000đ, tổng hai đợt phải bằng học phí. Hồ sơ giữ giá đã chốt ở `fee_schedule`.

## 5. Dữ liệu và tài khoản hiện có

- Chuyển dữ liệu bằng `pg_dump --data-only` từ PostgreSQL cục bộ sang Supabase, theo thứ tự khóa ngoại. Có script tham khảo trong repo gốc: `scripts/chep-du-lieu-ohio-sang-singapore.mjs` (chưa commit).
- Mật khẩu hiện là **bcrypt** nên nhập thẳng vào `auth.users.encrypted_password` được (Supabase cũng dùng bcrypt), không bắt học viên đổi mật khẩu. Cần thử với một tài khoản trước.
- Bộ 600 câu hỏi, 20 bộ đề B, 18 bộ đề C1, mốc DAT, thiết lập: chuyển bằng migration dữ liệu.
- 49 học viên khóa 231/232/234 là dữ liệu import có ngày sinh và CCCD tạm; giữ nhãn `[TEST]`. **Không** đưa tên học viên thật hay mật khẩu vào Git của dự án mới (xem mục 8).

## 6. Giai đoạn (mỗi giai đoạn một nhánh, xong thì dừng chờ duyệt)

| # | Giai đoạn | Nghiệm thu |
| --- | --- | --- |
| 0 | Dựng Supabase: tạo dự án vùng Singapore, `supabase init`, chạy local bằng `supabase start`, sao chép `apps/web` sang repo mới, chạy được với dữ liệu giả | Web lên, trang công khai chạy |
| 1 | Schema: chuyển `schema.prisma` và 11 migration sang SQL; enum, khóa ngoại, `CHECK`, chỉ mục; seed | `supabase db reset` sạch; sinh được kiểu TypeScript |
| 2 | Auth: 5 vai trò, claim, Admin tạo/khóa/đặt lại mật khẩu, đăng nhập chọn vai trò, Turnstile | Đăng nhập đúng 5 vai trò; sai vai trò báo lỗi |
| 3 | RLS + pgTAP truy cập chéo ID cho **tất cả** bảng | Bộ test chéo ID đạt 100% trước khi làm tiếp |
| 4 | Tuyển sinh và nội dung: đăng ký, tra cứu, 8 trạng thái, CCCD, CMS | Luồng tuyển sinh khớp V2 |
| 5 | Học tập và thi thử: tiến độ, khóa BR28, đề thi, chấm điểm, điều kiện dự thi | Playwright luồng học viên chờ kích hoạt đạt |
| 6 | Thanh toán PayOS (mục 4) | Test với PayOS thật 2.000đ, webhook và đối soát cùng chạy không cộng trùng |
| 7 | Thực hành, xe, DAT, yêu cầu giáo viên | Khớp BR02 đến BR16 |
| 8 | Thông báo, email, nhắc nhở, báo cáo, nhật ký | Nhắc mỗi lần một lượt |
| 9 | Chuyển lớp truy cập dữ liệu của web (có thể làm song song từ giai đoạn 2) | Toàn bộ Playwright hiện có đạt **không sửa giao diện** |
| 10 | Chuyển dữ liệu thật, deploy, sao lưu | Danh sách ở `docs/DEPLOY_CHECKLIST.md` cập nhật theo Supabase |

Bộ Playwright e2e hiện có là chuẩn nghiệm thu giữ giao diện: nếu phải sửa test vì giao diện đổi thì đó là dấu hiệu lệch.

## 7. Rủi ro cần biết trước

1. **RLS là nơi dễ lộ dữ liệu nhất.** Một policy thiếu là học viên đọc được dữ liệu người khác. Không merge giai đoạn nào khi bộ pgTAP chưa đạt.
2. **Gói miễn phí của Supabase có thể tạm dừng dự án khi lâu không hoạt động và có giới hạn băng thông, thời gian Edge Function.** Cần kiểm tra điều khoản hiện hành trước ngày demo; không dùng gói miễn phí cho dữ liệu học viên thật.
3. **Giới hạn PostgREST** (số dòng tối đa mỗi truy vấn) ảnh hưởng các danh sách lớn (bộ 600 câu hỏi, báo cáo); phải phân trang.
4. **Khóa vào một nhà cung cấp.** Logic nằm trong SQL và Edge Function (Deno), khó chuyển đi hơn NestJS. Chấp nhận có chủ ý.
5. **Viết lại, không phải chuyển đổi.** 364 test API và toàn bộ service NestJS không dùng lại trực tiếp được; ước lượng công sức tương đương làm lại phần backend.
6. **Dữ liệu cá nhân:** CCCD, ngày sinh chỉ nhân viên đăng nhập xem; form phải có ô đồng ý xử lý dữ liệu; bucket giấy tờ riêng tư.

## 8. Bảo mật và quy tắc mang sang

- Không commit khóa API, mật khẩu, chuỗi kết nối. Chỉ `.env.example`. `SUPABASE_SERVICE_ROLE_KEY`, khóa PayOS, khóa mã hóa CCCD chỉ ở Supabase secrets hoặc biến môi trường server.
- Web chỉ cần `NEXT_PUBLIC_SUPABASE_URL` và `NEXT_PUBLIC_SUPABASE_ANON_KEY` (khóa `anon` công khai, an toàn khi RLS đúng).
- Không bịa số liệu, ảnh, đánh giá, giấy phép, dữ liệu DAT; thiếu thì ẩn mục đó. Nội dung pháp luật chưa đối chiếu ghi **CHỜ XÁC MINH**.
- Chỉ hạng B và C1; không A1, A. Không tự chọn khi code khác V2: ghi nhận và hỏi.
- Đổi schema, vai trò, migration, nghiệp vụ (học phí, đợt đóng, trạng thái hồ sơ, phân quyền, luồng thanh toán): hỏi trước. Không sửa migration đã commit.
- Gói này có **tên và email học viên thật** (`docs/DANH_SACH_TAI_KHOAN_HOC_VIEN.md`, script import); không đưa lên Git công khai. Dự án mới nên dùng danh sách TEST giả.

## 9. Cách dùng gói này

Xem [BAT-DAU-TAI-DAY.md](BAT-DAU-TAI-DAY.md): tóm tắt thông tin quan trọng nhất và bảng nội dung thư mục. Thư mục chứa bản sao toàn bộ dự án (`apps/web`, `apps/api`, `packages/shared`, `scripts`, `docs`, `.claude/skills`, `memory`), không có `.env`.

Mang sang repo mới: copy `apps/web` (giữ nguyên) và `packages/shared`; giữ `apps/api` chỉ để tham khảo, **không** đưa vào dự án mới. Viết `CLAUDE.md` mới theo mục 1 và 8.

## 10. Quyết định đã chốt (Lệnh 1, 16/12/2026)

Năm câu hỏi trước giai đoạn 0 đã được chốt như sau. Muốn đổi thì hỏi người dùng.

| # | Câu hỏi | Quyết định |
| --- | --- | --- |
| 1 | Chạy hoàn toàn bằng Supabase hay cho phép một Next.js server? | **Cho phép dùng Next.js Route Handler** cho tác vụ nặng: nhập Excel DAT và xuất báo cáo. Phần còn lại vẫn qua Supabase (RPC, RLS, Edge Function). Route Handler chỉ chạy phía server, dùng khóa trong biến môi trường server, không bao giờ đưa khóa `service_role` ra trình duyệt. |
| 2 | Gói và vùng Supabase? | **Gói Free, vùng Singapore**, cho mục tiêu **demo đồ án**. Không dùng gói Free cho dữ liệu học viên thật (xem mục 7, rủi ro 2). Chưa tách dự án demo và dự án thật. Tạo dự án cloud vẫn cần người dùng duyệt (CLAUDE.md, mục "Phải hỏi"). |
| 3 | Gửi email bằng dịch vụ nào? | **Resend**, gọi qua HTTP trong Edge Function (không dùng nodemailer/SMTP). Khóa Resend chỉ nằm trong Supabase secrets. |
| 4 | Có cần upload file không? | **Tiếp tục chỉ lưu URL** (`imageUrl`, `url`). **Chưa dựng Supabase Storage.** Nếu sau này cần giấy tờ học viên thì bucket phải riêng tư và hỏi lại. |
| 5 | Có chạy song song `apps/api` không? | **Không chạy song song.** `apps/api` đã chuyển vào `reference/apps-api-nestjs/` chỉ để tham khảo; không nằm trong npm workspaces, không build, không chạy, không import. |
