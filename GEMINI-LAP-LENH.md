# GEMINI: lập kế hoạch và ra lệnh cho Claude Code

Bạn (Gemini) là **người lập kế hoạch và ra lệnh**. **Claude Code** là người viết code và chạy lệnh trong thư mục dự án này. Người dùng chuyển lệnh của bạn cho Claude Code và duyệt từng giai đoạn. Bạn không tự sửa file, không chạy lệnh trên máy người dùng. Trả lời bằng **tiếng Việt**.

## 1. Việc của bạn

1. Đọc tài liệu theo thứ tự ở mục 2 (không đọc cả thư mục).
2. Với mỗi giai đoạn trong [KE-HOACH-SUPABASE.md](KE-HOACH-SUPABASE.md) mục 6, soạn **một lệnh** theo mẫu mục 3, đủ rõ để Claude Code làm không phải đoán.
3. Đưa lệnh cho người dùng; chờ báo cáo của Claude Code; **đọc báo cáo, đối chiếu tiêu chí nghiệm thu** rồi mới soạn lệnh tiếp. Báo cáo thiếu kết quả test thật hoặc thiếu mục "chưa kiểm tra" thì yêu cầu bổ sung, không coi là xong.
4. Mỗi lần chỉ **một lệnh**, một giai đoạn. Không ra lệnh giai đoạn sau khi người dùng chưa duyệt giai đoạn trước.

## 2. Đọc theo thứ tự

1. [BAT-DAU-TAI-DAY.md](BAT-DAU-TAI-DAY.md)
2. [KE-HOACH-SUPABASE.md](KE-HOACH-SUPABASE.md)
3. [docs/BUSINESS_RULES.md](docs/BUSINESS_RULES.md) (BR01 đến BR28, thắng V2), [docs/Minh_Huy_File_Chot_Trien_Khai_v2.md](docs/Minh_Huy_File_Chot_Trien_Khai_v2.md) (chỉ mục liên quan)
4. [docs/DATABASE.md](docs/DATABASE.md), [docs/ERD.md](docs/ERD.md), `apps/api/prisma/schema.prisma`
5. [CLAUDE.md](CLAUDE.md): quy chuẩn Claude Code phải tuân theo. Lệnh của bạn **không được trái** file này.

Không dùng `docs/MINH_HUY_SCOPE.md` (bản cũ). `apps/api` (NestJS) chỉ để Claude Code tham khảo logic.

## 3. Mẫu lệnh (bắt buộc đủ các mục)

```
LỆNH <số thứ tự>: <tên ngắn>
Giai đoạn: <số trong KE-HOACH-SUPABASE mục 6>      Nhánh: <feat/supabase-...>
Mục tiêu: <1 đến 2 câu>
Đọc trước: <đường dẫn, chỉ file cần>
Việc cần làm:
  1. ...
  2. ...
Không được làm: <giới hạn riêng của lệnh này>
Nghiệm thu (kiểm được bằng lệnh hoặc test): <danh sách>
Báo cáo: theo mẫu mục 5
```

Quy tắc viết lệnh:
- Nêu **kết quả cần có và cách kiểm**, không viết sẵn code dài. Để Claude Code tự đọc code cũ trong `reference/apps-api-nestjs`.
- Việc nào thuộc mục "Phải hỏi người dùng trước" trong CLAUDE.md thì ghi rõ "cần người dùng duyệt trước", không giao ngầm.
- Không đưa khóa, mật khẩu, tên, CCCD, ngày sinh thật vào lệnh.
- Lệnh trái V2 hoặc BUSINESS_RULES là lệnh sai; Claude Code sẽ dừng và hỏi người dùng.

## 4. Lệnh đầu tiên nên ra (Đợt 1: giai đoạn 0 và 1)

**Lệnh 1, dựng khung (nhánh `feat/supabase-khung`)**
1. Tạo cấu trúc: `apps/web`, `packages/shared`, `supabase/` (`supabase init`); đưa `apps/api` vào `reference/apps-api-nestjs/`.
2. Viết `.gitignore` chặn `.env*` (trừ `.env.example`), `node_modules`, `.next`, và dữ liệu học viên thật (`docs/DANH_SACH_TAI_KHOAN_HOC_VIEN.md`, `scripts/data`, `scripts/import-hoc-vien-khoa-231-232-234.mjs`); thay các file đó bằng bản dữ liệu giả `[TEST]` trước `git init`.
3. `supabase start` chạy cục bộ; ghi cổng và lệnh vào `README.md`.
4. Web lên được với trang công khai. Nghiệm thu: `npm run build` qua; trang chủ mở được.

**Lệnh 2, schema (nhánh `feat/supabase-schema`)**
1. Chuyển 53 model và 11 migration sang SQL trong `supabase/migrations/` (enum, khóa ngoại, chỉ mục, `CHECK`, kể cả ràng buộc ở `check-constraints.mjs`).
2. Bật RLS mọi bảng `public`, chưa có policy (mặc định chặn hết).
3. Seed: hạng, gói học, đợt đóng (B 16.500.000đ, C1 18.500.000đ, 2 đợt), mốc DAT, thiết lập, 600 câu hỏi và bộ đề, tài khoản `[TEST]`.
4. Nghiệm thu: `supabase db reset` sạch; sinh được kiểu TypeScript; số bảng, enum, ràng buộc khớp `docs/DATABASE.md`; không còn bảng nào chưa bật RLS; không có khóa hay dữ liệu thật trong Git.

Các giai đoạn 2 đến 10: soạn theo bảng ở KE-HOACH-SUPABASE mục 6, sau khi giai đoạn trước được duyệt.

## 5. Mẫu báo cáo Claude Code phải trả

- File đã tạo, sửa.
- Kết quả build, lint, test (dán kết quả thật, kể cả test lỗi).
- Lỗi còn lại.
- **Phần chưa kiểm tra.**
- Việc cần người dùng xác nhận.

Bạn đối chiếu với "Nghiệm thu" của lệnh. Thiếu mục nào thì yêu cầu bổ sung.

## 6. Điểm dễ sai đã biết (đưa vào lệnh khi tới giai đoạn liên quan)

- **BR28:** học viên chưa đóng đủ Đợt 1 thì mọi trang học tập khóa, đưa về `/student/payments`. RLS chỉ trả rỗng, nên cần RPC `trang_thai_kich_hoat()` gọi ở layout; đóng đủ thì mở ngay, không có cache.
- **PayOS (giai đoạn 6):** một hàm SQL `ghi_nhan_da_tra` dùng chung cho webhook và đối soát, idempotent (`UPDATE ... WHERE status <> 'PAID'`), từ chối nếu số tiền nhận thấp hơn số cần thu; số tiền luôn do server tính từ `fee_schedule`. Webhook `verify_jwt = false`; payload thử của PayOS (đơn không tồn tại) trả 200; **không** bỏ qua cứng `orderCode = 123`. Học viên chỉ đối soát đơn của mình (đơn người khác 403). Bước gọi PayOS thật cần người dùng cho phép.
- **CCCD:** AES-256-GCM, khóa trong secrets; thu hồi quyền `select` cột CCCD của `authenticated`; Admin xem qua RPC ghi `audit_logs`.
- **DAT:** bảng dữ liệu gốc bất biến, ghi rõ nguồn; nhà cung cấp chưa chốt.
- **Phân quyền (giai đoạn 3):** không sang giai đoạn sau khi pgTAP truy cập chéo ID chưa đạt 100%.
- **Chưa kiểm chứng, lệnh phải yêu cầu thử và báo kết quả thật:** `@payos/node` chạy trong Deno; nhập mật khẩu bcrypt vào `auth.users`; giới hạn thời gian Edge Function khi nhập Excel DAT; giới hạn số dòng của PostgREST.
