# Báo cáo Kiểm định QA Supabase (Đồng bộ `95d1797` + Playwright E2E)

- **Ngày kiểm định:** 16/12/2026
- **Worktree / Nhánh:** `minh-huy-antigravity` (`feat/supabase-qa-handlers`)
- **Commit đồng bộ từ Claude Code:** `95d1797` (`fix: build route dat/bao-cao, xuat bao cao du dong, chan cong thuc CSV, pgTAP 54 bang`) — merge fast-forward `e9c9f46..95d1797` sạch, 0 xung đột.
- **Kết luận tổng thể:** **CHƯA ĐỦ ĐIỀU KIỆN SANG LỆNH 5 (DEPLOY)** — còn **2 lỗi thực tế** trong Playwright E2E (`GET /api/users` trả `200` thay vì `403` cho `TEACHER`/`STUDENT`, và `auth.spec.ts:29` timeout trên `/admin/users`) cần Claude Code vá trước khi deploy.

---

## 1. Xác nhận đồng bộ nhánh (`git log -n 3 --oneline`)

```text
95d1797 (HEAD -> feat/supabase-qa-handlers, feat/supabase-core-all) fix: build route dat/bao-cao, xuat bao cao du dong, chan cong thuc CSV, pgTAP 54 bang
d3f2d75 fix(web): nut Xem truoc nhap DAT khong con ghi vao database
0f3d70f merge: route handlers dat/bao-cao va test pgtap tu feat/supabase-qa-handlers
```

---

## 2. Kiểm tra DB local qua MCP `supabase-local-ro` (chỉ đọc)

### 2.1. Tổng số bảng và trạng thái RLS

- **Tổng số bảng `public`:** `54`
- **Số bảng bật RLS (`rowsecurity = true`):** `54 / 54` (**100%**)
- **Số bảng tắt RLS (`rowsecurity = false`):** `0`
- **Tên bảng thứ 54 (mới bổ sung so với 53 bảng gốc):** `public.he_thong_khoa` (`rowsecurity = true`)

### 2.2. Dữ liệu seed chuẩn và độ sạch DB

| Hạng mục | Kết quả truy vấn MCP thực tế | Trạng thái |
| --- | --- | --- |
| Học phí hạng B (số sàn & tự động) | `16.500.000đ` (`B MANUAL`, `B AUTO`) | Đạt |
| Học phí hạng C1 (số sàn) | `18.500.000đ` (`C1 MANUAL`) | Đạt |
| Ngân hàng câu hỏi hoạt động | `600 / 600` câu | Đạt |
| Bộ đề thi thử cố định | Hạng B: `20` đề, Hạng C1: `18` đề | Đạt |
| Dữ liệu rác DAT / 1.201 hồ sơ test | `dat_import_jobs = 0`, `dat_raw_records = 0`, `dat_sessions = 0`, `registrations = 0` (trước khi nạp fixture E2E) | Sạch |
| Dữ liệu học viên thật | `0` (chỉ có tài khoản `[TEST]` và fixture `e2e.*`) | Sạch |

---

## 3. Kiểm tra cắt đuôi NestJS bằng Graphify & đối chiếu tĩnh

- **Graphify (`export-supabase/graphify-out/graph.json`):** `apps/web` có `838` node, **`0`** cạnh tham chiếu tới `apps/api`, `reference/apps-api-nestjs/` hoặc cổng `:3001`.
- **Mã nguồn `apps/web/src/` và `apps/web/next.config.ts`:** `0` tham chiếu tới `:3001`, `rewrites`, `NEXT_PUBLIC_API_URL`, hay `reference/apps-api-nestjs/`.
- **Bộ khung Playwright (`apps/web/playwright.config.ts`, `apps/web/e2e/*.spec.ts`):** đã cập nhật harness bỏ `npm run start:dev -w api` / `:3001` / `../api/.env` sang `http://localhost:3000` (không sửa bất kỳ assertion giao diện nào).
- **Tồn đọng nhỏ cần dọn (vùng sở hữu Claude Code):** `apps/web/.env.example:13` vẫn còn dòng `NEXT_PUBLIC_API_URL=http://localhost:3001`.

---

## 4. Kết quả chạy Playwright E2E & kiểm chứng Route Handlers

### 4.1. Bộ Playwright E2E hiện có (`apps/web/e2e/`)

| File test | Kết quả | Chi tiết |
| --- | --- | --- |
| `e2e/admissions.spec.ts` | **3/3 PASS** | Đăng ký khóa học (bắt buộc tick đồng ý), tra cứu mã không tồn tại, tư vấn viên lọc 9 trạng thái hồ sơ |
| `e2e/chup-anh-bao-cao-con-lai.spec.ts` | **2/2 PASS** | Trang chủ, form đăng ký, Admin `/admin/registrations`, `/admin/dat/imports`, `/admin/reports` |
| `e2e/kich-hoat-hoc-vien.spec.ts` | **3/3 PASS** | BR27 học viên chờ kích hoạt bị đẩy về `/student/payments`; BR28 thu quầy lẻ thiếu Đợt 1; thu đủ Đợt 1 mở khóa `/student/theory` |
| `e2e/smoke.spec.ts` | **17/17 PASS** | 13 trang công khai mobile 375px không lỗi/tràn ngang; học phí & mốc DAT khớp DB; 404 bài viết; khách thi thử B và chọn đề C1 Đề số 2 |
| `e2e/test-hoc-vien-giao-vien.spec.ts` | **5/5 PASS** *(chạy độc lập)* | HV-1 dashboard + F5, HV-2 lộ trình bộ đề + ảnh câu hỏi + nộp bài, HV-3 lý thuyết/lịch/thực hành/học phí + chặn `/admin/classes`, GV-1 đủ 4 học viên phụ trách, GV-2 lịch dạy/DAT + chặn `/admin/classes` *(lưu ý: ở lượt chạy gộp 38 test gặp HTTP 401 cuối lượt khi phiên song song đổi mật khẩu/chạm rate-limit)* |
| `e2e/auth.spec.ts` | **4/7 PASS, 3 FAIL** | PASS: chưa đăng nhập -> `/login`, sai mật khẩu, học viên redirect từ `/thi-thu`, chọn sai vai trò báo lỗi. **FAIL:** `auth.spec.ts:29` (timeout 30s), `auth.spec.ts:50` x2 (`GET /api/users` trả `200` thay vì `403` cho `TEACHER` và `STUDENT`) |
| `e2e/lo-trinh-bo-de.spec.ts` | **1 SKIPPED** | Mặc định skip khi chưa đặt `E2E_LO_TRINH=1` |

### 4.2. Kiểm chứng trực tiếp 2 Next.js Route Handlers

- `POST /api/dat/import?step=preview`:
  - `STUDENT` -> `403`
  - `ADMIN` gửi file `.txt` sai định dạng -> `400 {"message":"Chỉ nhận file .csv hoặc .xlsx"}`
  - `ADMIN` gửi `sample.csv` hợp lệ -> `200` (`totalRows: 1, readyRows: 1, duplicateRows: 0, errors: []`)
- `GET /api/reports/export`:
  - `STUDENT` -> `403`
  - `ADMIN` -> `200` (`.xlsx` hợp lệ 7.944 byte, đủ 6 sheet; xác nhận qua MCP đã ghi `audit_logs` id `116`, `action = 'EXPORT_REPORT_WITH_NATIONAL_ID'`)
  - `CONSULTANT` -> `200` (`.xlsx` 3.554 byte, cột CCCD bị che `******`)
  - `ACCOUNTANT` -> `200` (`.xlsx` 4.578 byte, cột CCCD bị che `******`, **không** có cột `Ngày sinh`)
  - `TEACHER` -> `200` (`.xlsx` 2.671 byte, chỉ xuất đúng 4 học viên được phân công & đã kích hoạt, CCCD bị che `******`)

---

## 5. Danh sách lỗi cần Claude Code vá

1. **`[apps/web/src/lib/data/routes.ts:90 — GET /api/users]` -> `[Không kiểm vai trò ADMIN trước khi đọc bảng users; PostgREST áp RLS chinh_chu trả HTTP 200 kèm dòng của chính TEACHER/STUDENT thay vì 403, làm FAIL 2 test e2e/auth.spec.ts:50]` -> `[Kiểm tra vai trò ADMIN trước khi truy vấn (gọi sb.rpc("auth_role") và ném LoiHttp(403, "Không có quyền") nếu khác ADMIN, hoặc bọc vào RPC security definer kiểm auth_role() = 'ADMIN' với ERRCODE 42501)]`**
2. **`[apps/web/src/components/portal/shell.tsx:110 + apps/web/src/lib/session.ts + POST /api/auth/logout]` -> `[e2e/auth.spec.ts:29 (admin thấy danh sách tài khoản, cookie không đọc được từ trang) timeout 30s tại trang /admin/users; log server đồng thời phát sinh lỗi prerender Next.js 16 "Route /admin: Next.js encountered the unstable value Date.now() while prerendering" khi cacheComponents: true kết hợp supabaseServer()]` -> `[Gọi await connection() trước khi khởi tạo supabaseServer() trong session.ts/shell.tsx để tránh lỗi prerender Date.now(), đồng thời kiểm tra phản hồi xóa cookie của POST /api/auth/logout khi bấm Đăng xuất trên /admin/users]`**
3. **`[apps/web/.env.example:13]` -> `[Còn sót dòng NEXT_PUBLIC_API_URL=http://localhost:3001 ngay dưới chú thích đã bỏ NestJS]` -> `[Xóa dòng NEXT_PUBLIC_API_URL=http://localhost:3001]`**

---

## 6. Phần chưa kiểm tra

- Chưa chạy `lo-trinh-bo-de.spec.ts` (yêu cầu bật `E2E_LO_TRINH=1`, ghi dữ liệu lượt thi mới).
- Chưa test giải mã CCCD thật bằng `NATIONAL_ID_ENC_KEY` trên `GET /api/reports/export` (biến `NATIONAL_ID_ENC_KEY` không có trong `.env.local` tạm nên `ADMIN` trả rỗng thay vì lộ ciphertext — đúng nguyên tắc an toàn).
- Không chạy `supabase db reset`, không gọi PayOS thật `2.000đ`, không gửi email Resend thật, không đụng Supabase Cloud, không merge `main`, không push remote.
