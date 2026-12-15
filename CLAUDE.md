# Quy chuẩn dự án: Minh Huy trên Supabase (đồ án làm lại)

Hệ thống website và quản lý đào tạo lái xe ô tô Minh Huy. Chỉ hạng **B** và **C1**. Trả lời người dùng bằng **tiếng Việt**.

Nguồn nghiệp vụ chuẩn: [docs/Minh_Huy_File_Chot_Trien_Khai_v2.md](docs/Minh_Huy_File_Chot_Trien_Khai_v2.md) (V2), rồi [docs/BUSINESS_RULES.md](docs/BUSINESS_RULES.md) (BR01 đến BR28, thắng V2 nếu khác nhau). Kế hoạch dựng lại: [KE-HOACH-SUPABASE.md](KE-HOACH-SUPABASE.md). Hiện trạng dự án gốc: [docs/PROGRESS.md](docs/PROGRESS.md). Code hoặc tài liệu khác V2 thì ghi nhận và hỏi, không tự chọn. `docs/MINH_HUY_SCOPE.md` là bản cũ, không dùng.

## Phân vai

- **Gemini** lập kế hoạch và ra lệnh theo mẫu trong [GEMINI-LAP-LENH.md](GEMINI-LAP-LENH.md).
- **Claude Code (bạn)** thực hiện lệnh. Lệnh do người dùng dán vào chat.
- **Người dùng** duyệt từng giai đoạn và là người duy nhất cho phép việc ở mục "Phải hỏi".

Nhận lệnh:
1. Chỉ làm đúng phạm vi trong lệnh. Thiếu hoặc mơ hồ thì hỏi người dùng, không tự suy ra thêm việc.
2. Lệnh trái V2, BUSINESS_RULES hoặc file này, hoặc đụng mục "Phải hỏi", thì **dừng, nêu rõ chỗ trái, hỏi người dùng** trong chat. Không làm theo ngầm.
3. Xong thì dừng và báo cáo theo mẫu ở GEMINI-LAP-LENH.md mục 5, rồi chờ lệnh tiếp.

## Cấu trúc đích

| Thư mục | Nội dung |
| --- | --- |
| `apps/web` | Next.js App Router, TypeScript, Tailwind CSS. **Giữ nguyên giao diện** |
| `supabase/` | `migrations/` (SQL), `functions/` (Edge Function), `tests/` (pgTAP), `seed.sql` |
| `packages/shared` | Hằng số, kiểu dùng chung |
| `docs` | Tài liệu |
| `reference/apps-api-nestjs` | Mã NestJS cũ, **chỉ để tham khảo**, không chạy, không import |

## Công nghệ đã chốt

Next.js, TypeScript, Tailwind CSS, **Supabase** (PostgreSQL, Auth, RLS, RPC, Edge Function, Realtime, pg_cron), PayOS, Playwright, pgTAP, npm, Git. Bỏ NestJS và Prisma. Chỉ thay lớp truy cập dữ liệu của web (`lib/session.ts`, `lib/send.ts`, `lib/api.ts`), giữ tên hàm và dạng JSON trả về.

## Quy tắc làm việc

- Mỗi giai đoạn một nhánh riêng. Không merge vào `main` khi người dùng chưa duyệt.
- Chỉ đọc file liên quan đến việc đang làm. Không quét cả thư mục.
- Phân quyền theo từng bản ghi bằng **RLS**; mọi bảng ở schema `public` bật RLS, có test pgTAP truy cập chéo ID.
- RPC `security definer`: `search_path = ''`, tự kiểm vai trò đầu hàm, không tin `user_id` từ client.
- Không bịa số liệu, ảnh, đánh giá, giấy phép, dữ liệu DAT. Thiếu thì ẩn mục đó. Dữ liệu seed ghi rõ `[TEST]`.
- Cuối giai đoạn: build, lint, test, rồi cập nhật `docs/PROGRESS.md` (đã làm, lỗi còn lại, việc cần người dùng xác nhận). Báo cáo ngắn, dán kết quả test thật.
- Mỗi lệnh làm đổi quyết định, số liệu hoặc hiện trạng: cập nhật luôn mọi tài liệu liên quan trong cùng lượt.
- Không sửa migration đã commit; thay đổi schema = migration mới.

## Phải hỏi người dùng trước

Tạo hoặc đổi dự án Supabase trên cloud, đổi gói; chạy migration lên cloud; đổi nghiệp vụ (học phí, đợt đóng, trạng thái hồ sơ, phân quyền, luồng thanh toán, luật kích hoạt BR28); đổi công nghệ hoặc nâng major; thêm thư viện lớn; merge, push, xóa hoặc ghi dữ liệu thật; gọi PayOS thật hoặc gửi email thật.

## Phạm vi và nội dung

- Năm vai trò, không thêm bớt: `ADMIN`, `CONSULTANT`, `ACCOUNTANT`, `TEACHER`, `STUDENT`. Không dùng `STAFF`.
- Giáo viên chỉ thấy học viên được phân công; học viên chỉ thấy dữ liệu của mình.
- DAT nằm trong phạm vi: không giả định có API hay GPS, giữ nguyên dữ liệu gốc và ghi rõ nguồn. Nhà cung cấp DAT **chưa chốt**, không tự quyết.
- Không sao chép chữ, ảnh, logo của website mẫu.
- Nội dung pháp luật chưa đối chiếu văn bản gốc ghi **CHỜ XÁC MINH**.

## Bảo mật

- **Không mở, đọc, in, commit `.env`**, khóa API, mật khẩu, chuỗi kết nối. Chỉ `.env.example` vào Git. Người dùng tự điền khóa; không xin qua chat, không in ra log.
- `SUPABASE_SERVICE_ROLE_KEY`, khóa PayOS, khóa mã hóa CCCD chỉ ở Supabase secrets hoặc biến môi trường server. Web chỉ có `NEXT_PUBLIC_SUPABASE_URL` và khóa `anon`.
- CCCD, ngày sinh là dữ liệu cá nhân: chỉ nhân viên đăng nhập xem; form có ô đồng ý xử lý dữ liệu. Chỉ ADMIN xem CCCD đủ, mỗi lần xem ghi `audit_logs`.
- Thư mục này có tên và email học viên thật (`docs/DANH_SACH_TAI_KHOAN_HOC_VIEN.md`, `scripts/import-hoc-vien-khoa-231-232-234.mjs`, `scripts/data`). **Không đưa vào Git**; thay bằng dữ liệu giả `[TEST]` trước khi `git init` hoặc commit.

## Skill của dự án

- `minh-huy-domain`: nghiệp vụ, số liệu đã chốt.
- `payos-integration`: quy tắc thanh toán (viết cho NestJS; áp dụng lại cho Edge Function theo KE-HOACH-SUPABASE.md mục 4).
