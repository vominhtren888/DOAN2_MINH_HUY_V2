# Tiến độ thực tế

Cập nhật 09/12/2026, nhánh `main`: đã merge `integration/merge-all` (`feat/cms-reports` 6–10B, `feat/idor-tests` 11A, `feat/production-deploy` 12, `feat/admissions` 4) và 3 nhánh giao diện còn thiếu (`feat/missing-student-ui`, `-teacher-ui`, `-admin-ui`). Đã push lên `origin/main`. Kế hoạch 12 tuần: [KE-HOACH.md](KE-HOACH.md). Quyết định: [BUSINESS_RULES.md](BUSINESS_RULES.md).

## Tối ưu tốc độ tải trang và API (18/12/2026, nhánh `perf/toi-uu-toc-do`, chưa commit)

- Bundle: tách `lib/format.ts` để client không kéo theo `supabase-js` và bảng route; `recharts` nạp bằng `next/dynamic`.
- Vòng gọi Supabase: `React.cache` cho client và dữ liệu trong một lượt render; `taiTruoc` tải dữ liệu song song với kiểm vai trò; khách không cookie không gọi `auth_me`.
- Cache 60 giây chỉ cho dữ liệu công khai (site-info, khóa học, khai giảng, bài viết, FAQ, danh sách bộ đề); xóa cache khi nhân viên lưu qua web. Câu hỏi và đáp án **không** cache vì chỉ học viên đã đóng Đợt 1 được đọc.
- Migration `20261222000000` thêm 18 index, mới áp ở local. **Cần người dùng cho phép mới đẩy lên Cloud.**
- Còn lại: `apps/web/.env.local` làm mọi lời gọi Supabase lỗi `Cannot convert argument to a ByteString` (khóa anon có ký tự tiếng Việt), cần điền khóa thật.

## Tài liệu đồ án theo kiến trúc Supabase (18/12/2026, chưa commit)

- Viết lại `ARCHITECTURE.md`; cập nhật `BAO_CAO_DO_AN_2.md`, `SLIDE_BAO_VE_DO_AN_2.md` (8 sơ đồ Mermaid kết xuất được). Không sửa code, không chạy lại test. Bản `.docx` chưa xuất lại.
- Phát hiện khi đối chiếu code: web chưa đăng ký kênh Realtime nào (chuông thông báo cần tải lại trang); cookie phiên `@supabase/ssr` không phải HttpOnly.

## Security Advisor P2 và dữ liệu mẫu (18/12/2026, chưa commit; migration đã áp lên cloud)

- `20261221000000_view_cong_khai_invoker.sql`: 9 view `cong_khai_*` chuyển `security_invoker = true`, thu quyền của `anon`/`authenticated` (web chỉ đọc qua RPC).
- 10 hàm `security definer` mà `anon` gọi được đều phục vụ khách hoặc đăng nhập, không thu quyền; Advisor sẽ vẫn cảnh báo.
- `scripts/seed-du-lieu-demo-cloud.mjs`: 3 đợt, 3 lớp, 3 xe mẫu; chạy lại không trùng.
- Cloud: đã áp migration, Advisor hết lỗi `security_definer_view`; script seed đã chạy trên cloud (3 đợt, 3 lớp, 3 xe).
- Kiểm cục bộ: pgTAP 250/250 qua; script chạy 2 lần không trùng.

## Lệnh 1: nền Supabase, làm sạch dữ liệu, schema và seed (16/12/2026, nhánh `feat/supabase-nen-mong`, chờ duyệt)

**Đã làm**
- `git init`, nhánh nền `main` (bản sao đã làm sạch), làm việc ở `feat/supabase-nen-mong`. Không push, không merge.
- Dữ liệu học viên thật: `docs/DANH_SACH_TAI_KHOAN_HOC_VIEN.md` và `scripts/import-hoc-vien-khoa-231-232-234.mjs` đã chuyển ra ngoài repo (`../du-lieu-that-ngoai-git/`, không đọc nội dung), thay bằng bản `[TEST]`; cả hai và `scripts/data/` nằm trong `.gitignore`. Một email học viên thật trong mục này của PROGRESS.md đã ẩn.
- `apps/api` chuyển sang `reference/apps-api-nestjs/` (git mv), gỡ khỏi npm workspaces và khỏi script gốc (`dev:api`, `db:*`). `apps/web` và `packages/shared` giữ nguyên.
- `supabase/` khởi tạo bằng `supabase init` (CLI 3.6.0, `config.jsonc`, `project_id = minh-huy`).
- `supabase/migrations/`: 10 migration Prisma chép nguyên theo thứ tự (đổi 2 chỗ: `btree_gist` vào schema `extensions`, `forbid_change()` có `search_path` cố định) + `20261216120000_bat_rls_moi_bang.sql` bật RLS cho 53 bảng, chưa có policy. Có đủ 53 bảng, 28 enum, 95 khóa ngoại, 6 EXCLUDE, partial unique, 3 trigger bất biến; `payments_one_paid_cash` không tạo lại (BR28).
- `supabase/seed.sql` (sinh bằng `scripts/sinh-seed-supabase.mjs`): hạng B và C1, 3 gói, 6 đợt, mốc DAT (BR08), settings, 600 câu, cấu hình đề BR20, 20 đề B và 18 đề C1 (BR21), 5 tài khoản `[TEST]`.
- `supabase/tests/rang_buoc.sql`: bản SQL của `check-constraints.mjs`, thêm kiểm số bảng, enum, RLS, index.
- `KE-HOACH-SUPABASE.md` mục 10: ghi 5 quyết định đã chốt. `apps/web/.env.example`: thêm biến Supabase.

**Kết quả kiểm**: Đã cài OrbStack (Docker 29.8.2), chạy thành công `npx supabase start`, `npx supabase db reset` (11 migration + `seed.sql` sạch), sinh kiểu TypeScript `apps/web/src/types/database.ts` (1470 dòng), chạy `supabase/tests/rang_buoc.sql` trên PostgreSQL 17 thật (`OK: các ràng buộc, trigger và RLS hoạt động`; truy vấn chứng minh 53 bảng, 28 enum, 0 bảng `rowsecurity = false`, 0 index `payments_one_paid_cash`). `npm run lint -w web` và `npm run build -w web` (89/89 trang) qua; trang chủ `/` trả HTTP 200.

**Quyết định đã chốt trước Lệnh 2**
1. Dùng OrbStack chạy full stack Supabase cục bộ.
2. Giữ nguyên tên bảng/cột kiểu Prisma (`camelCase` có ngoặc kép) để khớp 100% `DATABASE.md` / `ERD.md` và adapter web.
3. `users.passwordHash` của 5 tài khoản `[TEST]` chuyển sang Supabase Auth ở Lệnh 2; Playwright e2e cắt đuôi NestJS ở Lệnh 4.

## Tra cứu câu hỏi và nút Thoát ôn tập (15/12/2026, nhánh `feat/tra-cuu-cau-hoi`, chờ duyệt)

- `/student/theory`: menu và tiêu đề đổi thành "Tra cứu câu hỏi". Ô tìm từ khóa trong câu hỏi và đáp án của kho 600 câu, lọc Ô tô hạng B / Xe tải C1, tab "Top 50 câu hay sai" (tính từ mọi bài thi thử đã nộp trong database). Hiện câu hỏi, đáp án đúng, giải thích, tối đa 50 câu.
- API mới `GET /api/practice/search` (`@VaiTro('STUDENT')`, không đổi schema). Đáp án chỉ trả qua đường này và các đường ôn tập sẵn có; không thêm quyền xem đáp án cho vai trò khác.
- `/student/practice-questions`: thêm nút **Thoát** khi đang làm bài, về màn chọn chế độ.
- Việc 3 (bạn xác nhận 16/12/2026: chỉ cần Top 50 câu hay sai, Biển báo, Mẹo ghi nhớ, lấy nội dung từ web, bạn chịu trách nhiệm cho phép): ba mục menu mới. `/student/top-50` lấy từ database của trung tâm (không chép số liệu site mẫu). `/student/signs`: 234 biển (số hiệu, tên, mô tả, 6 nhóm) lấy từ thi.laixeanninh.vn, lưu tĩnh ở `apps/web/src/lib/bien-bao.ts`, hình biển (232 file PNG, 3,9 MB) tải về `apps/web/public/bien-bao/` từ site đó theo yêu cầu của bạn. `/student/tips`: mẹo ghi nhớ lấy từ site đó. Biển báo và Mẹo ghi nhớ bạn đã xác nhận 16/12/2026 nên đã gỡ nhãn CHỜ XÁC MINH; không đổi schema. Ô tô hạng B / Xe tải C1 đã có bộ lọc ở trang tra cứu.
- Lưu ý: trang danh sách chương/bài học cũ không còn trên menu (`/student/theory/[lessonId]` vẫn còn); V2 mục 294 ghi `/student/theory` là danh sách bài học, cần bạn xác nhận. Tìm kiếm chưa bỏ dấu (gõ không dấu sẽ không khớp).
- Kiểm tra: build, lint, `npm test` (31 test) đạt; truy vấn tìm kiếm chạy đúng trên database cục bộ. Chưa thử trên trình duyệt với đăng nhập (mật khẩu test cục bộ không đăng nhập được từ máy tôi) và chưa có test e2e riêng cho endpoint mới.

## Đã làm

- Monorepo npm: `apps/web`, `apps/api`, `packages/shared`.
- Database: 44 bảng, 5 migration (`init`, `design_v2`, `dat_requirements`, `training_schema`, `training_constraints`), đã áp lên Neon ([DATABASE.md](DATABASE.md)).
- Seed: hạng B, C1, gói học, đợt đóng, mốc DAT (đã chốt: km khớp văn bản, giờ 12/20/24), thông tin trung tâm. Đã áp migration và seed lên Neon ngày 09/12/2026.
- Tài liệu: V2, kiến trúc, database, ERD, kế hoạch.
- Website công khai (làm trước auth): 7 API GET `/api/public/*`, 12 trang. Dữ liệu lấy từ database lúc có người xem; web đọc `NEXT_PUBLIC_API_URL` (mặc định `http://localhost:3001`), API đọc `WEB_URL` cho CORS.
- Thêm `class-validator`, `class-transformer` cho `ValidationPipe`.

## Gộp nhánh (`integration/merge-all`, đã vào `main` 09/12/2026)

- Thứ tự: `feat/cms-reports` làm gốc, rồi `feat/idor-tests` (tự động), `feat/production-deploy` (xung đột PROGRESS), `feat/admissions` (xung đột 8 file, giữ cả hai phía). Không có migration mới, không đụng Neon, không mở `.env`, không chạy Playwright.
- `admissions/mail.ts` nay dùng `apps/api/src/mail.ts` (một cấu hình SMTP); `lib/send.ts` giữ cả `call` và `send` (có `onData`); menu Admin giữ đủ mục, thêm "Hồ sơ đăng ký" cho Admin và tư vấn viên.
- Kiểm tra: `nest build`, `next build`, lint API sạch, 23 unit, 285/285 e2e API (Prisma giả). Chưa chạy lint web riêng, Playwright, build Docker.
- Đã merge vào `main` (fast-forward) sau khi bạn duyệt; `main` đi trước `origin/main` 10 commit, chưa push.

## Giai đoạn 2: database đào tạo (đã áp lên Neon, đã vào `main`)

- Sửa `schema.prisma`, thêm 2 migration: đào tạo, thi thử, thực hành, DAT, thông báo, 5 vai trò, 8 trạng thái hồ sơ (BR09 đến BR13).
- Đã thử trên database tạm (tạo rồi xóa trên Neon): migration chạy sạch, ràng buộc chống trùng giờ, trạng thái, chỉ ghi thêm hoạt động. Sau khi áp, Neon khớp `schema.prisma`.
- Phần đào tạo mới có bảng; mới có API đọc ghi danh (xem giai đoạn 3).

## Giai đoạn 3: đăng nhập và phân quyền (đã vào `main`)

- API: đăng nhập, đăng xuất, đổi mật khẩu (`/api/auth/*`); Admin tạo, khóa/mở, đặt lại mật khẩu (`/api/users`); đọc ghi danh theo quyền (`/api/enrollments`).
- JWT trong cookie HttpOnly 8 giờ; khóa tài khoản và đổi mật khẩu có hiệu lực ngay. Giới hạn đăng nhập 5 lần/phút mỗi email, 20 lần/phút mỗi IP. Nhật ký ghi vào `audit_logs`.
- Web: `/login`, `/admin`, `/admin/users`, `/teacher`, `/student`, `/account/password`.
- Seed 5 tài khoản TEST khi `.env` có `SEED_TEST_PASSWORD`; đã tạo trên Neon ngày 09/12/2026.
- Thêm thư viện: `@nestjs/jwt`, `@nestjs/passport`, `@nestjs/throttler`, `passport`, `passport-jwt`, `bcrypt`.

## Giai đoạn 4: tuyển sinh (đã vào `main`)

- `/dang-ky`: hai tab "Nhận tư vấn" (PUB03) và "Đăng ký khóa học" (PUB04), chỉ hạng B, C1; ô đồng ý xử lý dữ liệu bắt buộc (kiểm tra cả ở API). Học phí và đợt đóng bên cạnh form đọc từ database. Nút "Đăng ký" ở header, trang chủ, trang hạng B/C1 (chọn sẵn hạng), học phí, khai giảng, liên hệ, footer.
- Đăng ký khóa học: kiểm tra SĐT 10 số, CCCD 12 số, tuổi (giả định ở [KE-HOACH.md](KE-HOACH.md)), đợt khai giảng còn mở; cấp mã `MH` + 8 ký tự ngẫu nhiên; học phí từng đợt chốt vào hồ sơ. CCCD mã hóa AES-256-GCM, tìm trùng bằng HMAC; thiếu khóa thì API từ chối (503) chứ không lưu dạng chữ.
- `/tra-cuu` (PUB06): mã + SĐT qua POST, chỉ trả mã, trạng thái, hạng, ngày gửi.
- Chống spam: Cloudflare Turnstile (thiếu khóa: máy phát triển bỏ qua, production đóng form) và `@nestjs/throttler` 5 lần/phút mỗi IP cho 3 form công khai.
- `/admin/registrations` (ADMIN, CONSULTANT; kế toán, giáo viên, học viên bị 403): lọc 8 trạng thái kèm số lượng, xem chi tiết (CCCD giải mã, mỗi lần xem ghi `audit_logs`), ghi chú, chuyển trạng thái theo bảng [DATABASE.md](DATABASE.md) mục 11.2, lịch sử, danh sách yêu cầu tư vấn.
- Chỉ Admin, khi hồ sơ "Đã duyệt": tạo tài khoản STUDENT bằng Gmail với mật khẩu ngẫu nhiên hiện một lần (BR01, BR09); tạo lớp; ghi danh vào lớp cùng hạng (đổi sang `ASSIGNED` và tạo `enrollments` trong một transaction).
- Email xác nhận (mã đăng ký, link tra cứu, không chứa CCCD) qua SMTP khi khách nhập email; nút gửi lại ở trang chi tiết.
- Không đổi schema, không thêm migration. Thêm thư viện `nodemailer`.


## Giai đoạn 6: thi thử và cổng giáo viên (API commit `b31e154` trên `feat/cms-reports`; giao diện chưa làm)

Không đổi schema, không thêm migration.

- Xong phần API: `/api/exams/overview`, thi thử công khai không lưu (`/api/exams/trial`, danh sách câu nằm trong token có chữ ký), thi thử học viên có lưu lịch sử (`/api/student/exams`), ôn tập (`/api/practice/*`), quản trị câu hỏi, nhập CSV, cấu hình đề theo ngày hiệu lực, bộ đề cố định, kết quả (`/api/admin/*`), phân công giáo viên có lịch sử, cổng giáo viên (`/api/teacher/students`).
- Chấm ở server; đề đang làm không trả đáp án đúng, giải thích, điểm liệt. Sai câu điểm liệt là không đạt. Nộp quá giờ hơn 2 phút thì bỏ câu trả lời gửi lên.
- Seed: 30 câu `[TEST]` (6 điểm liệt) khi có `SEED_TEST_PASSWORD`; đã chạy trên Neon ngày 09/12/2026. Không seed cấu hình đề: Admin tự nhập.
- Kiểm tra: lint sạch, 10 unit, 58 API e2e (Prisma giả), có test truy cập chéo ID học viên và giáo viên.
- Chưa làm: toàn bộ giao diện web (mới có `lib/exam.ts`, hàm `call` trong `lib/send.ts`, màu `go`), Playwright, `npm run build` toàn repo.

## Phần 7A: API thực hành và xe (commit `b31e154` trên `feat/cms-reports`)

Không đổi schema, không thêm migration.

- `/api/vehicles`: Admin thêm, sửa, xóa (xe đã dùng thì chỉ ngừng sử dụng); giáo viên chỉ đọc.
- `/api/admin/practice/schedules`: Admin xem, tạo, sửa, hủy lịch. Giáo viên của lịch là giáo viên đang phụ trách học viên. Xe phải đang dùng, đúng hạng và loại số của học viên. Đổi giờ hoặc xe thì lịch về chờ xác nhận. Lịch đã ghi nhận buổi học hoặc đã hủy thì không sửa.
- Chặn trùng giờ cùng giáo viên, cùng xe, cùng học viên: kiểm tra trong transaction Serializable, ràng buộc EXCLUDE trong database chặn lần cuối (báo 409).
- `/api/teacher/practice/schedules`: giáo viên chỉ thấy lịch của học viên mình đang phụ trách; xác nhận lịch; ghi nhận buổi học (điểm danh, giờ bắt đầu và kết thúc, nội dung, nhận xét, đánh giá kỹ năng) sau khi đã xác nhận. Lịch của người khác hoặc ID không có đều trả 403.
- `/api/student/practice`: học viên chỉ thấy lịch và buổi học của mình; nhận xét đặt ẩn thì không trả.
- Test: `apps/api/test/practice.e2e-spec.ts` (Prisma giả) cho trùng lịch giáo viên, xe, truy cập chéo ID giáo viên và học viên. Người dùng tự chạy build, lint, test.
- Chỗ lệch: bảng `practice_sessions` không có cột nguồn. Người ghi lưu ở `recordedById`; nguồn `MANUAL` chỉ ghi trong `audit_logs` và trả trong phản hồi. Muốn lưu nguồn trên chính dòng thì phải đổi schema (cần duyệt).
- Chưa làm: sửa buổi học đã ghi nhận (quy trình điều chỉnh chưa chốt), giáo viên dạy thay.

## Phần 7B: giao diện thực hành và xe (commit `b31e154`)

- Admin: `/admin/vehicles` (thêm xe, ngừng/dùng lại, xóa), `/admin/driving-practice` (tạo lịch, hủy lịch; trùng giáo viên hoặc xe hiện khung cảnh báo đỏ). Chỉ chọn được học viên đang học, đã có giáo viên; danh sách xe lọc theo hạng và loại số của học viên.
- Giáo viên (thẻ dọc, nút to cho điện thoại): `/teacher/schedule` (lịch sắp tới, xác nhận), `/teacher/driving-practice` (điểm danh, giờ bắt đầu, thời lượng phút, nội dung, nhận xét, thêm từng kỹ năng).
- Học viên: `/student/schedule` (lịch sắp tới), `/student/driving-practice` (số buổi đã ghi nhận theo BR15, nhận xét, kỹ năng).
- Menu bên trái thêm các mục trên. Giờ hiển thị theo múi Asia/Ho_Chi_Minh; giờ nhập theo giờ máy người dùng.
- Kiểm tra: chỉ chạy `tsc` (code mới sạch). Chưa chạy build, chưa thử trên trình duyệt, chưa có Playwright.
- Chưa làm: Admin đổi giờ hoặc xe của lịch trên giao diện (API đã có), lọc lịch theo ngày.

## Phần 8A: API DAT (commit `b31e154` trên `feat/cms-reports`)

Không đổi schema, không thêm migration, không thêm thư viện (dùng `papaparse`, `exceljs` có sẵn). Code ở `apps/api/src/dat/`.

- `DatProviderAdapter` (`dat-logic.ts`): mỗi nguồn đổi dữ liệu về bộ cột chuẩn; đối chiếu, chống trùng, lưu trữ dùng chung. Chỉ có nguồn file. Không có adapter API giả lập; viết khi có nhà cung cấp và tài liệu API thật.
- Mẫu cột file (của dự án, không phải định dạng nhà cung cấp): `ma_ban_ghi`, `ma_ghi_danh` hoặc `email_hoc_vien`, `bien_so`, `ma_thiet_bi`, `bat_dau`, `ket_thuc`, `quang_duong_km`, `thoi_gian_phut`, `ban_dem_phut`. Giờ không ghi múi giờ hiểu là giờ Việt Nam. Tối đa 5.000 dòng, 5 MB, `.csv` hoặc `.xlsx`.
- `/api/admin/dat/*` (chỉ ADMIN): thêm, sửa, xóa nguồn và thiết bị (đã dùng thì chỉ ngừng); `imports/preview` (kiểm tra, báo lỗi theo dòng, đối chiếu ghi danh, xe, thiết bị, đánh dấu trùng; không ghi gì); `imports/commit` (lưu `dat_import_jobs`, `dat_raw_records`, `dat_sessions`); `sessions/manual` (nguồn `MANUAL`, người nhập, chưa xác minh, ghi nguồn gốc số liệu); `PATCH sessions/:id` (hiệu chỉnh, bắt buộc lý do).
- Chống trùng: `dedupKey` = nguồn + mã bản ghi nguồn; không có mã thì băm ghi danh, giờ bắt đầu, giờ kết thúc, quãng đường. Ghi bằng `skipDuplicates`, nên nhập lại cùng file không tạo bản ghi mới.
- Không suy ra xe từ thiết bị (thiết bị có thể đã chuyển xe); không tự gắn giáo viên hay buổi thực hành vào phiên DAT.
- Hiệu chỉnh chỉ sửa `dat_sessions`, ghi `dat_adjustment_logs` (trước/sau) và `audit_logs`; không đụng `dat_raw_records`. Hai người sửa cùng lúc: người sau nhận 409.
- `/api/dat/progress` và `/api/dat/progress/:enrollmentId`: học viên chỉ của mình, giáo viên học viên đang được phân công, Admin toàn trung tâm. ID ngoài phạm vi trả 403. Mốc lấy từ bảng `dat_requirements`.
- Tiến độ chính thức chỉ cộng phiên nguồn file/API đã xác minh (BR08, BR12). Nhập tay và chưa xác minh tách thành nhóm riêng (`syncedUnverified`, `manualVerified`, `manualUnverified`), không cộng vào phần trăm. Ban đêm: `DONE`, `MISSING` hoặc `NO_DATA` khi nguồn không cung cấp.
- Test (người dùng tự chạy): `apps/api/src/dat/dat-logic.spec.ts`, `apps/api/test/dat.e2e-spec.ts` (Prisma giả) cho nhập trùng, không ghi đè dữ liệu gốc, nhập tay, truy cập chéo ID của học viên và giáo viên. Đã chạy `tsc`, `lint` (không lỗi mới), `nest build`.
- Thêm sau (phần 8B): `GET /api/admin/dat/sessions` lọc theo nguồn, trạng thái, ghi danh; tối đa 300 phiên mới nhất, chưa phân trang. Chưa có test riêng (chỉ ADMIN, theo quyền của controller).
- Chưa làm: sửa giờ bắt đầu/kết thúc của phiên; liên kết phiên DAT với buổi thực hành; lọc báo cáo theo xe, giáo viên, khoảng thời gian; tải file mẫu.

## Phần 8B: giao diện DAT (commit `b31e154`)

- Admin: `/admin/dat/providers`, `/admin/dat/devices` (gắn hoặc tháo xe), `/admin/dat/imports` (chọn nguồn, tải CSV/XLSX, xem trước: tổng dòng, dòng lỗi theo số dòng, dòng trùng; bấm "Xác nhận nhập" mới ghi; lịch sử nhập kèm dòng lỗi), `/admin/dat/sessions` (lọc theo nguồn, trạng thái; nhập tay; điều chỉnh từng phiên kèm lý do, chỉ gửi trường đã đổi), `/admin/dat/reports` (số học viên, số đủ mốc, km đã xác minh, km nhập tay, bảng từng học viên).
- Giáo viên: `/teacher/dat`, bảng tiến độ học viên đang phụ trách.
- Học viên: `/student/dat`, thanh tiến độ km và giờ (xanh lá = đã xác minh, tính tiến độ; xám = chưa xác minh; vàng = nhập tay, không tính), trạng thái ban đêm, bảng tổng theo nguồn, danh sách phiên có nhãn nguồn và trạng thái.
- Code: `apps/web/src/lib/dat.ts`, `apps/web/src/components/portal/dat.tsx`, `apps/web/src/app/admin/dat/dat-forms.tsx`. Menu bên trái thêm các mục DAT.
- Kiểm tra: chưa chạy build, lint, chưa mở trên trình duyệt (người dùng tự kiểm tra).
- Chưa làm: xem lịch sử điều chỉnh của từng phiên, sửa giờ bắt đầu/kết thúc, lọc báo cáo theo xe/giáo viên/thời gian, tải file mẫu, phân trang.

## Phần 9A: API học phí và PayOS (commit `b31e154` trên `feat/cms-reports`)

Không đổi schema, không thêm migration, không thêm thư viện (`@payos/node` 2.0.6 có sẵn). Code ở `apps/api/src/payments/`.

- Học phí lấy từ database: `registrations.feeSchedule` (chốt lúc đăng ký); hồ sơ chưa có thì lấy `fee_installments` của gói. Client chỉ gửi `FULL` (đóng đủ, chỉ khi chưa đóng đợt nào) hoặc `INSTALLMENT` (đợt kế tiếp); số tiền gửi lên bị bỏ qua.
- `POST /api/payments/payos` (học viên), `POST /api/admin/payments/payos` (kế toán, Admin tạo đợt thu online): ghi `payments` PENDING trước (orderCode lấy từ sequence), rồi gọi PayOS; link hết hạn sau 15 phút, còn hạn thì dùng lại. PayOS lỗi thì giao dịch chuyển CANCELLED. Return URL `/student/payments/result`, Cancel URL `/student/payments/cancel` (theo `WEB_URL`).
- `POST /api/payments/payos/webhook` (công khai): kiểm chữ ký bằng `payos.webhooks.verify`; sai chữ ký trả 400. Mã giao dịch không có hoặc sai số tiền: trả 200, không đổi trạng thái, ghi audit (`PAYOS_WEBHOOK_UNKNOWN_ORDER`, `PAYOS_AMOUNT_MISMATCH`). Đúng thì ghi PAID, `paidAt`, `transactionRef`, `webhookData` bằng cập nhật có điều kiện `status <> PAID` trong transaction, nên gửi lặp chỉ ghi một lần. Giao dịch EXPIRED/CANCELLED mà PayOS báo đã trả vẫn được ghi nhận (tiền thật đã vào).
- `GET /api/payments/orders/:orderCode`: trang Return/Cancel chỉ đọc database, không gọi PayOS.
- `POST /api/payments/payos/sync/:orderCode` (học viên của chính hồ sơ, Admin, Kế toán; học viên khác 403): đối soát chủ động, hỏi PayOS bằng `paymentRequests.get` (khóa ở server). PayOS báo `PAID` và số tiền thực nhận không thấp hơn số cần thu thì ghi PAID qua cùng hàm `ghiNhanDaTra` với webhook (một transaction, cập nhật có điều kiện, rồi `xoaNhoNguoiDung`), nên webhook và đối soát cùng chạy vẫn chỉ cộng một lần. Chưa trả thì chỉ trả trạng thái PayOS. Web: nút "Kiểm tra / Cập nhật thanh toán" ở `/student/payments` (khi có giao dịch PENDING) và tự gọi một lần ở trang Return URL, để demo trên localhost không cần tunnel. Nhánh `feat/doi-soat-payos`, chờ duyệt. Webhook từ nay chấp nhận số tiền thực nhận lớn hơn số cần thu (trước đây phải đúng bằng); thấp hơn vẫn bị từ chối.
- Kế toán, Admin (`/api/admin/payments`): đối soát (lọc kênh, trạng thái, ngày tạo; tổng đã thu PayOS và tiền mặt), `debts` (công nợ từng hồ sơ, có cột trả thừa), `fee-plans` (xem đợt đóng theo gói), `cash` (ghi nhận tiền mặt, transaction Serializable chống ghi hai lần).
- Biên nhận: `GET /api/payments/receipts/:id`, số `BN-<orderCode>`, dựng từ giao dịch PAID và thông tin trung tâm trong `settings`.
- Quyền: học viên chỉ hồ sơ của mình (403 với ID khác); CONSULTANT, TEACHER không vào được học phí.
- Test (người dùng tự chạy): `apps/api/src/payments/payment-logic.spec.ts`, `apps/api/test/payments.e2e-spec.ts` (Prisma giả, ký webhook bằng SDK thật với khóa TEST, không gọi PayOS). Đã chạy `tsc`, `lint`: sạch.

## Phần 9B: giao diện học phí (commit `b31e154`)

- `/admin/payments` (ADMIN, ACCOUNTANT): ba mục Công nợ (tìm theo mã, tên, SĐT; lọc còn nợ; nút thu tiền mặt, tạo link PayOS gửi học viên), Đối soát giao dịch (lọc kênh, trạng thái, khoảng ngày), Đợt đóng theo gói (chỉ xem). Biên nhận: `/admin/payments/receipts/[id]`, có nút in.
- `/student/payments`: tổng học phí, đã đóng, còn phải đóng, từng đợt; nút đóng đủ hoặc đóng đợt kế tiếp, chuyển sang trang VietQR của PayOS; bảng giao dịch, biên nhận `/student/payments/receipts/[id]`.
- `/student/payments/result`, `/student/payments/cancel`: đọc trạng thái từ API; còn PENDING thì báo chờ xác nhận và tự tải lại mỗi 5 giây, tối đa 2 phút.
- Menu: "Học phí" cho Admin, kế toán, học viên.
- Kiểm tra: chưa chạy build, lint, chưa mở trên trình duyệt (người dùng tự kiểm tra).
- Chưa làm: hiện mã VietQR ngay trên trang (cần thư viện vẽ QR, chưa duyệt), gửi email biên nhận, phân trang, màn xem webhook sai số tiền (hiện chỉ có trong `audit_logs`), sửa học phí.

## Phần 10A: CMS và thông báo (nhánh `feat/cms-reports`, commit `b31e154`)

- API `/api/admin/cms/*` (ADMIN): danh mục, bài viết (nháp/đăng), FAQ, thiết lập `hotline`, `address`, `zalo`, `email`, `facebook`, `logo_url`, mốc DAT theo hạng và hộp số. Mọi lần sửa ghi `audit_logs`. `logo_url` thêm vào `/api/public/settings`.
- SEO dùng cột sẵn có: tiêu đề làm thẻ title, tóm tắt làm meta description, đường dẫn, ảnh. Bảng `posts` không có cột SEO riêng.
- API `/api/notifications`: hộp thư, số chưa đọc, đánh dấu đã đọc (chỉ dòng của mình), gửi. ADMIN gửi toàn hệ thống, theo vai trò, theo lớp hoặc chọn học viên; TEACHER chỉ gửi cho học viên đang phụ trách, có một ID ngoài phạm vi là trả 403 cả lần gửi.
- Email: `apps/api/src/mail.ts` (nodemailer, cùng cấu hình SMTP với `feat/admissions`). Không có `SMTP_HOST` thì bỏ qua email (`SKIPPED`). Gửi sau khi lưu, kết quả ghi `SENT`/`FAILED` từng người nhận; không ghi địa chỉ email vào log.
- Web: `/admin/posts` (+ `/new`, `/[id]`, danh mục), `/admin/faqs`, `/admin/settings`, `/admin/notifications`, `/teacher/notifications`, `/student/notifications`; chuông có số chưa đọc trên header mọi vai trò.
- Test viết sẵn, chưa chạy: `apps/api/test/notifications.e2e-spec.ts` (giáo viên gửi ngoài phạm vi bị 403, mỗi người chỉ đánh dấu thông báo của mình, CMS/nhật ký/báo cáo chặn 4 vai trò còn lại).
- Chưa làm: tải logo lên (chỉ nhập link), trình soạn thảo định dạng bài viết, hàng đợi gửi email (gửi trong tiến trình API, mất khi khởi động lại), phân trang hộp thư (100 dòng mới nhất).

## Phần 10B: báo cáo, dashboard, nhật ký (cùng nhánh, commit `b31e154`)

- API `/api/reports/dashboard` theo vai trò: CONSULTANT chỉ tuyển sinh, ACCOUNTANT chỉ học phí, ADMIN thêm đào tạo. `/api/reports/admin` (ADMIN): 6, 12, 24 tháng, gom theo tháng giờ Việt Nam: đăng ký, tư vấn, bài hoàn thành, thi thử đạt/chưa đạt, buổi thực hành theo điểm danh, km DAT tách đã xác minh/chưa xác minh/nhập tay, doanh thu PayOS/tiền mặt.
- API `/api/admin/audit-logs` (ADMIN, chỉ đọc): lọc người thực hiện, hành động, từ ngày, đến ngày; 50 dòng/trang.
- Web: `/admin` thành dashboard theo vai trò; `/admin/reports` (recharts, mỗi biểu đồ có bảng số liệu cho trình đọc màn hình); `/teacher/reports` (lý thuyết, thi thử, buổi thực hành có mặt, DAT km/giờ của học viên phụ trách, ghép từ API đã lọc theo phân công); `/admin/audit-logs`.
- Sửa lỗi lint cũ ở `components/portal/dat.tsx` (gán lại biến khi render).
- Kiểm tra: `tsc` web và API sạch (trừ `.next/types` cũ trỏ tới trang của `feat/admissions`), eslint sạch các thư mục đã sửa. Chưa chạy build, test, chưa mở trên trình duyệt.
- `/teacher/reports` và số liệu thi thử dựa vào API giai đoạn 6 (`/api/teacher/students`), commit cùng `b31e154`.

## Phần 11A: test IDOR và leo thang đặc quyền (nhánh `feat/idor-tests`)

- `apps/api/test/idor.e2e-spec.ts`, 177 ca, Prisma giả. Chạy riêng: `npm run test:e2e -w apps/api -- test/idor`.
- Phủ 36 endpoint có tham số id của mọi controller trên `feat/cms-reports`, với STUDENT, TEACHER, CONSULTANT, ACCOUNTANT: chưa đăng nhập 401; sai vai trò 403 và không truy vấn dữ liệu; bản ghi của người khác 403/404, không lộ trường dữ liệu, không ghi vào bản ghi người khác.
- Cách bắt lỗi: truy vấn không lọc theo người đăng nhập sẽ nhận một bản ghi "của người khác". Đã thử gỡ bộ lọc ở `/api/dat/progress/:id`: test đỏ 2 ca, trả lại thì xanh.
- Kết quả: không phát hiện lỗ hổng, không sửa code ứng dụng. Lint sạch, `nest build` qua.
- Chưa phủ: endpoint tuyển sinh (đã gộp, có test riêng `admissions.e2e-spec`, chưa thêm vào bộ 11A); vai trò ADMIN; luồng đúng của kế toán với `/api/payments/orders/:id` (handler gọi PayOS, đã có ở `payments.e2e-spec`); dữ liệu thật trên Neon.
- Ca đỏ có sẵn của `practice.e2e-spec` ("nối tiếp đúng giờ kết thúc...") đã sửa khi gộp: lỗi ở test (đếm cả dòng audit `LOGIN` của lần đăng nhập), code ứng dụng đúng.

## Giai đoạn 12: chuẩn bị deploy (nhánh `feat/production-deploy`, chưa deploy)

- `apps/api/Dockerfile` (multi-stage, node:24-slim, ESM, Prisma 6 sinh client lúc build; image chạy bằng user `node`, chỉ dependency production) và `.dockerignore`. Build từ thư mục gốc repo.
- `package-lock.json` thiếu `nodemailer` (đã có trong package.json từ phần 10A): đồng bộ lại, không đổi phiên bản gói khác. Thiếu thì `npm ci` trong Docker hỏng.
- Script `npm run db:migrate` (`prisma migrate deploy`); migration chạy từ máy, không chạy trong image.
- Cookie đăng nhập: luôn `Secure` khi `NODE_ENV=production` (trước chỉ dựa vào `WEB_URL` bắt đầu bằng https); vẫn HttpOnly, SameSite=Lax.
- Biến mới `TRUST_PROXY` (số proxy trước API, production = 2): trước đây chỉ tin proxy loopback, deploy khác máy thì mọi người chung một IP khi giới hạn đăng nhập.
- CORS giữ một tên miền `WEB_URL`; trình duyệt gọi API qua rewrite cùng tên miền web.
- `.env.example` của API và web liệt kê đủ biến, ghi rõ biến nào chỉ dùng dev.
- Tài liệu: [USER_GUIDE.md](USER_GUIDE.md), [DEPLOY_CHECKLIST.md](DEPLOY_CHECKLIST.md).
- Kiểm tra: `npm ci` sạch, `nest build` và `next build` (Vercel giả lập `NEXT_PUBLIC_API_URL`) qua, API 23 unit + 90/91 e2e (ca đỏ khi đó là lỗi test của `practice.e2e-spec`, đã sửa ở `integration/merge-all`), lint không lỗi mới.
- Chưa kiểm tra: build image Docker (máy không có Docker), chạy thật trên Render/Vercel, giá trị `TRUST_PROXY=2`, cách API trả lời lệnh gửi thử webhook của PayOS.

## Trang Admin còn thiếu (nhánh `feat/missing-admin-ui`, đã merge vào `main`)

- Thêm 8 trang dưới `apps/web/src/app/admin/`: `students`, `teachers`, `assignments`, `courses`, `classes`, `learning-content`, `questions`, `exam-results`; bảng dùng chung `table.tsx`; menu Admin thêm 8 mục.
- API chỉ sửa một chỗ: thêm `GET /api/admissions/classes` (ADMIN) để liệt kê lớp. Không đổi schema, migration.
- Đã thêm: sửa câu hỏi trên giao diện (`PUT admin/questions/:id`, giữ id đáp án), xem chi tiết bài thi `/admin/exam-results/[id]` (`GET admin/exam-results/:id`). Không đổi API.
- Đã chạy `tsc` và `eslint` cho `apps/web/src/app/admin` (sạch). Chưa build, mở trình duyệt, viết test cho `GET classes`.
- Chưa làm (cần API hoặc quyết định nghiệp vụ, chờ duyệt): API và trang bài học; sửa học phí, đợt đóng; sửa, xóa lớp.

## Đối chiếu mã chức năng V2 (09/12/2026)

Tính trên `integration/merge-all` sau khi gộp. "Thiếu" kèm phần còn thiếu.

| Mã | Chức năng | Trạng thái | Ghi chú |
| --- | --- | --- | --- |
| PUB01 | Khóa học, học phí | Xong | `/khoa-hoc/hang-b`, `/hang-c1`, `/hoc-phi` |
| PUB02 | Lịch khai giảng | Xong | `/lich-khai-giang`; database chưa có đợt |
| PUB03 | Đăng ký tư vấn | Xong | `/dang-ky` tab "Nhận tư vấn" |
| PUB04 | Đăng ký khóa học | Xong | `/dang-ky` tab "Đăng ký khóa học" |
| PUB05 | Hướng dẫn hồ sơ | Thiếu | Chưa có trang danh mục hồ sơ |
| PUB06 | Tra cứu hồ sơ | Xong | `/tra-cuu` |
| PUB07 | Tin tức, FAQ | Thiếu | Có danh sách, chi tiết, danh mục; chưa có tìm kiếm |
| PUB08 | Liên hệ | Xong | Gọi, Zalo, bản đồ, nút đăng ký tư vấn |
| ST01 | Đăng nhập, tài khoản | Thiếu | Có đăng nhập, đổi mật khẩu; chưa có tự quên/đặt lại mật khẩu (Admin đặt lại) |
| ST02 | Dashboard cá nhân | Thiếu | `/student` mới có danh sách khóa; chưa có giáo viên, lịch, tiến độ tổng quan |
| ST03 | Xem khóa học | Xong | `/student` |
| ST04 | Học lý thuyết | Thiếu | Chưa có API và trang chương, bài |
| ST05 | Tiến độ lý thuyết | Thiếu | Như ST04 (BR14) |
| ST06 | Luyện tập | Thiếu | Có API `/api/practice/*`, chưa có trang |
| ST07 | Thi thử | Thiếu | Có API `/api/student/exams`, chưa có trang |
| ST08 | Kết quả lý thuyết | Thiếu | Có API, chưa có trang |
| ST09 | Lịch học | Xong | `/student/schedule` có lịch lý thuyết và thực hành (Chặng 4) |
| ST10 | Theo dõi thực hành | Xong | `/student/driving-practice` |
| ST11 | Theo dõi DAT | Xong | `/student/dat` |
| ST12 | Học phí | Xong | `/student/payments` |
| ST13 | Hồ sơ cá nhân | Thiếu | Chưa có trang thông tin và trạng thái hồ sơ |
| ST14 | Thông báo | Xong | `/student/notifications`, chuông |
| TE01 | Đăng nhập | Xong | |
| TE02 | Dashboard | Thiếu | `/teacher` chưa có lịch và cảnh báo |
| TE03 | Học viên phụ trách | Thiếu | Có API `/api/teacher/students`, chưa có trang danh sách, hồ sơ |
| TE04 | Theo dõi lý thuyết | Thiếu | Có trong `/teacher/reports` (tỷ lệ); chưa có trang chi tiết bài, kết quả thi |
| TE05 | Lịch thực hành | Xong | `/teacher/schedule`, xác nhận lịch |
| TE06 | Ghi nhận buổi thực hành | Xong | `/teacher/driving-practice` |
| TE07 | Theo dõi DAT | Xong | `/teacher/dat` |
| TE08 | Thông báo học viên | Xong | `/teacher/notifications` |
| TE09 | Báo cáo | Xong | `/teacher/reports` |
| TE10 | Yêu cầu điều chỉnh | Thiếu | Chưa làm |
| AD01 | Đăng nhập, phân quyền | Xong | 5 vai trò |
| AD02 | Tài khoản | Xong | `/admin/users` |
| AD03 | Học viên | Xong | `/admin/students` (theo ghi danh, không CCCD); chưa có sửa thông tin |
| AD04 | Giáo viên | Xong | `/admin/teachers` (danh sách; tạo, khóa ở Tài khoản) |
| AD05 | Phân công | Xong | `/admin/assignments`, có lịch sử |
| AD06 | Khóa học, lớp | Thiếu | `/admin/courses` chỉ xem (chưa có API sửa học phí); `/admin/classes` tạo, xem lớp; chưa sửa, xóa lớp |
| AD07 | Học liệu | Thiếu | `/admin/learning-content` có chương; chưa có API, trang bài học |
| AD08 | Thi thử | Xong | `/admin/questions` (câu hỏi, CSV, cấu hình đề, bộ đề), `/admin/exam-results`; có sửa câu, xem chi tiết bài thi |
| AD09 | Thực hành | Xong | `/admin/driving-practice`, `/admin/vehicles` |
| AD10 | DAT | Xong | `/admin/dat/*`; chưa có nhà cung cấp thật |
| AD11 | Tuyển sinh | Xong | `/admin/registrations` |
| AD12 | Học phí | Xong | `/admin/payments` |
| AD13 | Giao dịch | Xong | `/admin/payments`; chưa thử PayOS thật |
| AD14 | Nội dung website | Xong | `/admin/posts`, `/admin/faqs`, `/admin/settings` |
| AD15 | Báo cáo | Xong | `/admin/reports`, `/admin` |
| AD16 | Nhật ký hệ thống | Xong | `/admin/audit-logs` |

Tổng: 31 Xong, 17 Thiếu (nhánh `feat/missing-admin-ui`, đã merge vào `main`). Nhiều mục Thiếu chỉ còn giao diện cho API giai đoạn 6.

## Cổng học viên còn thiếu (`feat/missing-student-ui`, đã merge vào `main`)

- API mới `apps/api/src/student/student.controller.ts` (không đổi schema): `GET /api/student/overview` (khóa, lớp, giáo viên đang phụ trách, lịch gần nhất, tiến độ lý thuyết, số buổi và giờ thực hành), `GET /api/student/theory`, `GET /api/student/lessons/:id`, `POST /api/student/lessons/:id/complete` (BR14: học viên tự bấm "Đã học xong", mở bài không tính). Chỉ nội dung đã công bố; ghi danh phải của chính học viên và đúng hạng của chương, sai trả 403.
- Trang mới: `/student/dashboard` (`/student` chuyển về đây), `/student/courses`, `/student/theory`, `/student/theory/[lessonId]`, `/student/progress`, `/student/profile` (đổi mật khẩu trong mục thu gọn), `/student/practice-questions` (hạng B/C1, theo chương hoặc chỉ câu điểm liệt, kiểm tra từng câu ở server), `/student/exams` (chọn đề ngẫu nhiên hoặc bộ đề, lịch sử), `/student/exams/[attemptId]` (phòng thi: đồng hồ đếm ngược, lưới câu hỏi, tự nộp khi hết giờ; sau khi backend chấm hiện điểm, đáp án đúng, giải thích).
- Menu học viên cuộn ngang trên điện thoại. `apps/web/e2e/auth.spec.ts` đổi URL sau đăng nhập của học viên thành `/student/dashboard`.
- Đã chạy `tsc` (web, api) và `eslint` cho phần mới, không lỗi. Chưa chạy build, test, chưa xem trên trình duyệt.
- Test e2e cho `/api/student/*` và `/api/teacher/requests` (kèm duyệt của Admin): `apps/api/test/student-teacher.e2e-spec.ts` (Prisma giả; có truy cập chéo ID ghi danh, chặn duyệt hai lần). Mới qua `tsc`; bạn tự chạy `npm test`.
- Chưa làm: màn hình thi chưa lưu đáp án giữa chừng lên server (chỉ giữ tạm trong sessionStorage của trình duyệt); chưa có nội dung học liệu nếu Admin chưa nhập (trang báo trống).

## Phần Teacher còn thiếu (`feat/missing-teacher-ui`, đã merge vào `main`)

- Đã được duyệt đổi schema: thêm bảng `teacher_requests` (enum `TeacherRequestType`, `TeacherRequestStatus`) và migration `20261209200000_teacher_requests` viết tay. Đã kiểm SQL (không có `DROP INDEX`, chỉ tạo enum, bảng, index, khóa ngoại) và áp lên Neon bằng `prisma migrate deploy` ngày 09/12/2026; `migrate status`: 6 migration, schema khớp. `prisma format` làm lệch khoảng trắng nhiều dòng trong `schema.prisma`, nội dung không đổi.
- API mới `apps/api/src/teachers/teacher-requests.controller.ts`: giáo viên gửi và xem yêu cầu của mình (`/api/teacher/requests`, ghi nhận ghi danh ngoài phạm vi trả 403, có audit); Admin xem và duyệt/từ chối (`/api/admin/teacher-requests`, chặn duyệt hai lần). Duyệt chỉ ghi quyết định, không tự đổi phân công hay dữ liệu DAT.
- Trang: `/teacher/dashboard` (`/teacher` chuyển về đây; số học viên, lịch sắp tới có nút xác nhận, cảnh báo chậm tiến độ), `/teacher/students`, `/teacher/students/[studentId]` (`studentId` là id ghi danh; lý thuyết theo chương, thi thử, thực hành, DAT), `/teacher/requests` (form và lịch sử), `/admin/teacher-requests` (duyệt). Menu mới cho giáo viên và Admin.
- Cảnh báo chậm tiến độ (`lib/teacher.ts`, đã chốt 14 ngày ngày 09/12/2026, xem BUSINESS_RULES): học viên đang học, vào khóa quá 14 ngày, mà chưa học xong bài lý thuyết nào, hoặc 14 ngày không có buổi thực hành có mặt, hoặc chưa có phiên DAT đã xác minh. 
- `apps/web/e2e/auth.spec.ts`: URL sau đăng nhập của giáo viên đổi thành `/teacher/dashboard`.
- Đã chạy `tsc` (web, api), `eslint`, `prisma validate`. Chưa chạy build, test, chưa xem trình duyệt. Test e2e đã thêm ở file nêu ở phần Cổng học viên.
- Công việc Cổng học viên chưa commit đang nằm trong `git stash` tên `student-ui-chua-commit`; lấy lại trên nhánh `feat/missing-student-ui` bằng `git stash pop`.

## Duyệt giao diện 09/12/2026 (Playwright, dev server, tài khoản seed)

- Đăng nhập STUDENT, TEACHER, ADMIN, ACCOUNTANT; mở mọi mục menu ở 390px và 1440px (STUDENT 12, TEACHER 8, ADMIN 26, ACCOUNTANT 3 trang). Không trang nào vỡ khung (không tràn ngang), không trang báo lỗi, không HTTP 5xx ở trang.
- Lỗi console còn lại: mọi trang cổng đăng nhập (cả trang cũ) ghi `Route ... uncached data during prerendering or a navigation` do `cacheComponents`/`partialPrefetching` của Next 16 (cảnh báo điều hướng tức thì, dev server; trang vẫn chạy đúng). Thử `export const instant = false` ở layout không hết, đã hoàn lại; sửa đúng cần bọc `<Suspense>` quanh phần lấy dữ liệu của từng trang, ngoài phạm vi nhỏ nhất nên chưa làm.
- Một lần đăng nhập STUDENT ở 390px trả 500 từ `/api/auth/login`; chạy lại cùng tài khoản trả 200. Chưa tái hiện được (nghi Neon khởi động chậm), cần theo dõi.
- `apps/api/package.json` có thêm `@nestjs/schedule` chưa được code dùng; không đưa vào commit.

## Chưa làm

- Phân công giáo viên (trang), chức năng học tập lý thuyết.
- Sửa thông tin hoặc đổi vai trò tài khoản.
- Tuần 5 đến 12 chưa có code ứng dụng. Tuần 1 còn thiếu SRS (`SRS.md` không có trong repo).

## Kiểm tra ngày 09/12/2026

`npm run build`, `npm run lint`, `npm test`, `npm run test:e2e` đều qua: 1 unit, 50 API (Prisma giả), 23 Playwright. Playwright giả lời gọi gửi đăng ký, không tạo hồ sơ trong database thật. Playwright dùng database thật: cần `apps/api/.env` có `SEED_TEST_PASSWORD`, và mỗi lần chạy ghi thêm dòng vào `audit_logs` (không xóa được).

## Lỗi và chỗ lệch còn lại

Học phí C1 chốt 18.500.000đ (BR06): seed và tài liệu đã khớp, kể cả V2.

Học viên đã cấp bằng không đăng ký lại được cùng gói ([DATABASE.md](DATABASE.md) mục 11.6).

`CLAUDE.md` chưa trỏ tới `BUSINESS_RULES.md` (bộ kiểm duyệt tự động chặn lần sửa này); cần thêm tay.

Đăng nhập:

- Kiểm tra truy cập chéo ID (gồm bộ 11A) chạy với Prisma giả; Neon chưa có ghi danh để thử bằng dữ liệu thật.
- Đăng xuất chỉ xóa cookie; bộ đếm giới hạn đăng nhập nằm trong bộ nhớ một tiến trình.
- Giới hạn theo IP dựa vào web và API cùng máy; triển khai khác máy phải chỉnh `trust proxy` trong `main.ts`.

Tuyển sinh:

- Chưa thử với Turnstile và SMTP thật (chưa có khóa). Email gửi lỗi chỉ ghi log, không báo khách.
- Tài khoản học viên nối với hồ sơ qua email: tạo tài khoản ghi Gmail vào hồ sơ.
- Chưa kiểm tra sĩ số đợt khai giảng; danh sách hồ sơ tối đa 200, chưa phân trang, chưa tìm kiếm.
- Tư vấn viên xem được CCCD, ngày sinh, địa chỉ ở trang chi tiết (V2 giao hồ sơ tuyển sinh cho vai trò này).

Website công khai:

- Database chưa có đợt khai giảng, bài viết, FAQ: trang chủ ẩn khối bài viết và FAQ.
- Trang tin chi tiết không tồn tại hiện "Không tìm thấy" nhưng mã HTTP vẫn 200 (do streaming).
- Chưa hiển thị ảnh bài viết; chưa phân trang tin (tối đa 50 bài).
- Khối học online, thi thử, DAT ghi rõ "Đang xây dựng".

## Nhóm A và nhắc nhở (nhánh `feat/group-a-reminders`, chưa build/test)

Đã viết: schema + migration `20261209220000_group_a_reminders` (chưa áp lên Neon), API học viên (checklist, câu hay sai, đặt giờ tập thêm, kỳ thi, phí), giáo viên (lịch rảnh/bận, xác nhận đủ tay lái), tư vấn viên (nguồn khách, lịch gọi lại), Admin (kỳ thi, 4 điều kiện, duyệt dự thi, kết quả, duyệt checklist, duyệt giờ tập thêm), kế toán (phí phát sinh), cron nhắc mỗi giờ. Xếp lịch Admin trả thêm `teacherBusyWarnings`. Chưa có test e2e truy cập chéo ID cho module mới.

Cần xác nhận: "lý thuyết >= 70%" hiểu là gì (đang dùng tiến độ bài học); "Thi lại" khác "Rớt" thế nào; cron cần `@nestjs/schedule` (đã thêm vào package.json); nhắc nhở chỉ gửi email khi đã cấu hình SMTP.

### Giao diện Nhóm A (build sạch, `npm test` 27/27, API e2e 293/293; chưa chạy Playwright)

- API sửa/thêm nhỏ, không đổi schema: `GET /api/student/exam-registrations` (đổi từ `student/exams` vì trùng `GET student/exams` thi thử của `ExamsController`, route cũ không bao giờ tới được); mới `RemindersController`: `POST /api/admin/reminders/run-now` (ADMIN, ACCOUNTANT; `RemindersService.run()` nay trả số nhắc đã gửi) và `GET /api/admin/reminders/tuition-alerts` (đợt 2 chưa đóng, còn <= 10 ngày hoặc quá hạn). Chưa có test e2e cho hai route mới.
- Chuông thông báo trên header mọi vai trò thành hộp thả xuống 5 thông báo mới nhất; khung `NoticeBox` (nổi bật) ở `/teacher/dashboard` (kèm phản hồi duyệt yêu cầu), `/student/dashboard`, `/admin` của Kế toán và đầu `/admin/payments` (kèm nhắc hạn đợt 2, 3 giao dịch PayOS mới, nút "Quét nhắc nợ ngay"). Hệ thống không tự tạo thông báo khi PayOS thu tiền hay khi Admin duyệt yêu cầu giáo viên: phần này đọc trực tiếp từ giao dịch và yêu cầu.
- Học viên: checklist giấy tờ ở `/student/profile` và tóm tắt ở dashboard; tab "Ôn các câu hay làm sai" ở `/student/practice-questions?tab=wrong`; đăng ký tập sa hình thêm ở `/student/driving-practice`; trang mới `/student/exam-schedule` (lịch thi, bảng điều kiện, kết quả, phí phát sinh; cảnh báo màu khi còn <= 10 ngày, <= 3 ngày, quá hạn).
- Giáo viên: lịch rảnh/bận/nghỉ phép ở `/teacher/schedule`; xác nhận đủ tay lái và nhận xét kỹ năng ở `/teacher/students/[id]`.
- Kế toán: `/admin/payments` thêm tab "Phí phát sinh" và "Cảnh báo công nợ đợt 2" (3 nhóm màu).
- Tư vấn: `/admin/registrations` thêm bộ lọc nguồn khách, "chỉ khách cần gọi hôm nay", cột nguồn và lịch hẹn (nổi bật khi đến hạn hoặc quá hạn); trang chi tiết thêm sửa nguồn, lịch hẹn và duyệt checklist giấy tờ (cả Admin).
- Admin: `/admin/exam-sessions` (tạo kỳ thi, chi tiết `[id]`: thêm học viên, bảng 4 điều kiện, điểm mô phỏng, duyệt/từ chối, kết quả Đậu/Rớt/Thi lại); `/admin/driving-practice` thêm khối lịch bận của giáo viên, cảnh báo khi tạo lịch trùng giờ bận, duyệt/từ chối đơn tập thêm.
- Chỗ tạm: lịch bận ghép theo tên giáo viên trong form xếp lịch (danh sách phân công chỉ có tên); giá tập thêm hiển thị lấy từ `extra_practice_fee` ở thông tin trung tâm, số tiền chính thức do API tính; "Thi lại" và "Rớt" chỉ là nhãn, chưa có luồng riêng (cần bạn xác nhận như phần trên).

### Sửa sau `/code-review medium` (Nhóm A)

- Đã sửa: ngày thi và hạn đóng đợt 2 gửi `YYYY-MM-DDT00:00:00Z` (cột DATE không còn lùi 1 ngày), nhắc nợ và `tuition-alerts` tính `today` là 0h UTC của ngày Việt Nam; nhắc nợ và nhóm "Quá hạn" chỉ gồm học viên STUDYING/EXAMINING/COMPLETED, hồ sơ không CANCELLED; lọc "gọi hôm nay" tính hết ngày theo giờ Việt Nam; banner học phí học viên chỉ hiện khi còn nợ > 0; `run-now` trả lỗi 500 nếu quét thất bại (cron vẫn chỉ ghi log); `notifications/me` còn 20 mục.
- Đã rà Guard: mọi route Nhóm A mới có `@Roles`; route học viên lọc `student.userId`, route giáo viên lọc `teacher.userId` hoặc `enrollmentScope`.
- **Còn thiếu (chưa viết)**: test e2e truy cập chéo ID cho `student/extra-bookings/:id/cancel`, `student/documents/:type`, `teacher/availabilities/:id`, `teacher/exam-registrations/:id/readiness` và các route `admin/reminders`. Dữ liệu cũ đã lưu ngày thi lệch 1 ngày (nếu có) cần kiểm tra tay.

## Quyết định 09/12/2026 (nhánh `feat/business-rules-1209`, đã sửa code, đã áp lên Neon, đã commit)

Tài liệu: V2, BUSINESS_RULES (BR17, BR19 đến BR24), DATABASE, KE-HOACH, USER_GUIDE. Code:

- Seed: bỏ gói và mốc DAT `C1 AUTO` (C1 chỉ số sàn). Script `apps/api/prisma/cleanup-c1-auto.ts` xóa phần đã có trên Neon (từ chối nếu có hồ sơ dùng gói này).
- Migration `20261209230000_exam_result_retake_only`: bỏ `FAILED` khỏi `ExamResult`, dòng cũ `FAILED` thành `RETAKE`. Web chỉ còn "Đậu" và "Thi lại (chưa đạt)". Admin ghi kết quả Thi lại thì học viên nhận thông báo.
- Điều kiện lý thuyết (BR17): `eligibility.ts` cần cả >= 70% bài học và có ít nhất một bài thi thử đạt (`passed`); bảng điều kiện trên web hiện cả hai vế.
- Seed cấu hình đề (hiệu lực 01/01/2026) và bộ đề: B 20 đề (30 câu, 20 phút, đạt 27), C1 18 đề (35 câu, 22 phút, đạt 32), dựng theo ma trận BR20 từ bộ 600 câu id 1001 đến 1600; chỉ chạy khi Neon có đủ 600 câu, không ghi đè nếu hạng đã có bộ đề. Có `assert` mỗi đề không trùng câu.
- CCCD: tư vấn viên thấy 6 số đầu rồi `******`; chỉ Admin thấy đủ. Trang chi tiết hồ sơ có cảnh báo trùng CCCD (mã và trạng thái hồ sơ khác, không lộ số).
- Web bỏ nhãn CHỜ XÁC MINH của km DAT (các mục pháp lý khác ở `/quy-dinh-moi`, khóa học vẫn giữ nhãn).
- Kiểm tra đã chạy: `prisma validate`, `tsc` web, `eslint` các thư mục đã sửa, 27 unit, 294 e2e API (Prisma giả). Chưa chạy: build, lint toàn repo, Playwright. `tsc` API báo lỗi cũ ở `reminders.service.ts` (không do thay đổi này; jest vẫn qua).
- Đính chính 11/12/2026: migration thực ra tới ngày 11/12 mới được áp (xem Chặng 4).
- **Đã áp lên Neon** (theo báo của bạn, 09/12/2026): migration, `cleanup-c1-auto.ts`, seed. Tôi chưa kiểm tra lại kết quả trên Neon vì máy làm việc không kết nối được.
- Chưa làm: ngày hiệu lực 1/3/2027 (đã chốt không áp); đề ngẫu nhiên chưa theo ma trận chương; `trainingHoursAuto` của C1 còn giá trị cũ (cột bắt buộc, không dùng); test IDOR cho route Nhóm A.

## Cần bạn xác nhận

1. ~~Đối chiếu mốc DAT~~ Đã chốt 09/12/2026: km khớp Thông tư 17/2026. Giờ giữ 12/20/24 (B tự động, B số sàn, C1), seed đã khớp.
2. ~~C1 số tự động~~ Đã chốt: xóa gói (BR23).
3. Các mục "Chưa chốt" trong [BUSINESS_RULES.md](BUSINESS_RULES.md). Riêng DAT: phiên nhập tay đã xác minh hiện không tính vào tiến độ chính thức; đổi thì sửa một dòng `bucketOf` trong `apps/api/src/dat/dat-logic.ts`.
4. Trước khi chạy thật: điền `JWT_SECRET`, bỏ `SEED_TEST_PASSWORD` và khóa 5 tài khoản TEST.
5. Mẫu cột file DAT ở phần 8A là tạm; khi có file xuất thật của nhà cung cấp thì đổi cách đọc cột cho khớp.
6. Schema không có bảng `payment_receipts` (V2 mục database có nhắc). Biên nhận đang dựng từ giao dịch đã thanh toán; muốn lưu biên nhận riêng (số tự tăng, hủy biên nhận) thì phải đổi schema.
7. CONSULTANT: V2 ghi "xem trạng thái cần tư vấn" với học phí; hiện chặn hoàn toàn. Có cần mở quyền xem không?
8. "Tạo đợt thu" đang hiểu là kế toán tạo link PayOS cho đợt kế tiếp của học viên; bảng đợt đóng theo gói chỉ xem, không sửa.
9. Đăng ký URL webhook với PayOS khi triển khai (cần HTTPS công khai): `<API>/api/payments/payos/webhook`.
10. Phần 6 đến 10B đã commit chung một lần (`b31e154`, sửa tài liệu ở commit sau) trên `feat/cms-reports` ngày 09/12/2026; đã gộp vào `main`.
11. Logo chỉ nhập link ảnh; tải ảnh lên cần nơi lưu file (chưa chốt). Bài viết không có cột SEO riêng; thêm cột thì phải đổi schema.
12. Tự điền vào `.env`: `NATIONAL_ID_ENC_KEY`, `NATIONAL_ID_HMAC_KEY` (chưa có thì form đăng ký khóa học báo lỗi), SMTP, cặp khóa Turnstile (`apps/web/.env.local` và `apps/api/.env`).
13. ~~Tư vấn viên xem CCCD~~ Đã chốt: chỉ Admin (BR24).
14. Tuổi tính đến ngày khai giảng + 2,5 tháng (giả định ở [KE-HOACH.md](KE-HOACH.md)).

## Đổi tên sang tiếng Việt (09/12/2026, nhánh `feat/business-rules-1209`, đã commit)

Quy ước: tiếng Việt không dấu, `camelCase` cho biến và hàm, `PascalCase` cho lớp, kiểu, component, `UPPER_SNAKE` cho hằng. Giữ nguyên tên bảng, cột, enum Prisma, khóa JSON của API, URL API, giá trị vai trò (`ADMIN`...), chuỗi lưu trong `audit_logs`, tên thư mục route của web, tên thư viện (`PrismaService`, `JwtStrategy`, `AppModule`).

- Đã đổi: tên khai báo cấp file (lớp, DTO, hằng, kiểu, hàm), phương thức controller và service ở `apps/api/src`; hàm, kiểu, component trong `apps/web/src/lib`, `components` và `app`; tên file và thư mục `apps/api/src` (ví dụ `admissions/` thành `tuyen-sinh/`, `exams/` thành `de-thi/`, `vehicles/` thành `xe/`).
- Chưa đổi: biến cục bộ, tên file trong `apps/api/test`, `prisma`, `apps/web/src` (tên thư mục route là URL), các tên chung chung dễ trùng (`call`, `send`, `input`, `row`, `day`, `Table`, `Section`...).
- Kiểm tra: `tsc` web sạch, 27 unit, 294 e2e API qua. `nest build` vẫn báo lỗi kiểu cũ ở `nhac-nho.service.ts` (trước đây là `reminders.service.ts`, không do đổi tên). Chưa chạy Playwright.

## Chốt nhánh `feat/business-rules-1209` (09/12/2026)

- Sửa `nest build` (`nhac-nho.service.ts`: `DANG_HOC` gõ kiểu `Prisma.EnrollmentWhereInput`, bỏ `as const`).
- Lỗi thật tìm thấy khi chạy API: nhắc học phí và cảnh báo đợt 2 tính "hôm nay" sai (`9/12/2026` ra `Invalid Date` khi ngày hoặc tháng 1 chữ số), nên quét nhắc nợ báo lỗi 500. Đã sửa bằng `homNayVN()` và thêm unit test.
- Trang tin/khóa học không tồn tại nay trả 404 thật: bỏ `loading.tsx` ở gốc và `tin-tuc`, chuyển vào `admin`, `student`, `teacher`, `account`. Thêm `export const instant = false` ở layout site và cổng đăng nhập; chưa xác nhận hết cảnh báo `uncached data` của Next 16 (dev vẫn in ở `/`, `/tin-tuc`).
- Đăng nhập: truy vấn đọc tài khoản thử lại tối đa 3 lần khi Neon ngủ (`prisma/thu-lai.ts`). Chưa kiểm chứng trên Neon thật.
- `idor.e2e-spec.ts` thêm: `student/extra-bookings/:id/cancel`, `student/documents/:type`, `teacher/availabilities/:id` (PATCH, DELETE), `teacher/exam-registrations/:id/readiness`, `admin/reminders/*`, `GET admin/dat/sessions`. Hủy đơn của người khác trả 409 (không lộ dữ liệu, không ghi). Chưa có test luồng đúng của `run-now`, `tuition-alerts`.
- `.gitignore` thêm `__pycache__/`. `apps/web/public/images` (6,4 MB ảnh câu hỏi) và `scripts/` (script, JSON, SQL 600 câu) chưa vào Git: chờ bạn quyết.
- Kiểm tra: `npm run build` (API, web) qua, lint web sạch, lint API chỉ còn cảnh báo, 28 unit, 332 e2e API. Chưa chạy Playwright, chưa kiểm tra Neon.
- Chưa làm (cần bạn duyệt hoặc quyết, hoặc việc lớn): đổi tên còn dở, mọi mục nhóm 5 đổi schema/nghiệp vụ, nhóm 6, nhóm 7.

## Chặng 1 (10/12/2026, nhánh `feat/business-rules-1209`, HOÀN THÀNH, đã merge vào `main`)

Không đổi schema, không thêm migration. Người dùng xác nhận build, lint, test và kiểm tra giao diện đã ổn.

- Học liệu: `/admin/learning-content/[id]` và API `admin/modules/:id` (đổi tên, hiện/tắt), `admin/modules/:id/lessons`, `admin/lessons/:id`, `admin/lessons/:id/resources`, `admin/resources/:id`. Chương và bài mới mặc định tắt. Tài liệu không có cột bật/tắt nên gỡ bằng xóa.
- Sửa lỗi liên quan BR17: bài đã tắt trước đây vẫn tính vào số bài đã học (mẫu số thì không), làm phần trăm bị cao.
- Lớp: sửa, xóa (chỉ lớp chưa có học viên; lớp có học viên không đổi hạng). Đợt khai giảng: xem, tạo, sửa ở `/admin/classes` (đợt đã có hồ sơ hoặc lớp không đổi hạng). Form đăng ký vẫn chỉ lấy đợt `OPEN` chưa qua ngày.
- Công khai: tìm tin `/tin-tuc?q=` (đã bỏ dấu từ 15/12/2026), trang `/huong-dan-ho-so` (yêu cầu chi tiết giấy tờ: CHỜ XÁC MINH), link ở chân trang.
- Còn thiếu: chưa chọn được hạng cho chương (chương tạo từ web dùng chung B và C1); sĩ số đợt chưa chặn đăng ký; lịch học lý thuyết (cần đổi schema); sửa học phí (BR26).

## Chặng 2 (10/12/2026, HOÀN THÀNH, đã merge vào `main`)

- Neon (đã đếm lại): 600 câu đang dùng (60 điểm liệt, 318 câu có ảnh, đủ file ảnh), gắn cả B và C1. Trước chặng này chưa có cấu hình đề và bộ đề nào; đã chạy seed (bỏ phần tài khoản TEST): B 20 đề x 30 câu, C1 18 đề x 35 câu.
- Đưa vào Git (commit `26ad739`): `apps/web/public/images`, `scripts/`. Bỏ qua PDF gốc và `scripts/data/parts/`.
- BR23: Neon còn gói và mốc DAT `C1 AUTO` (dù mục 09/12 ghi đã dọn). Bạn duyệt, đã chạy `cleanup-c1-auto.ts`: xóa 1 gói, 1 mốc DAT; còn 3 gói, 3 mốc.

## Chặng 3 (10/12/2026, nhánh `feat/br26-hoc-phi`, HOÀN THÀNH, đã merge vào `main` ngày 11/12/2026)

Không đổi schema, không thêm migration. Người dùng xác nhận build, lint, test và kiểm tra giao diện đã ổn.

- BR26, AD12: `PUT /api/admin/payments/fee-plans/:id` (chỉ ADMIN, ghi `audit_logs`), form "Sửa" ở `/admin/payments?tab=plans`. Luôn 2 đợt, tổng bằng học phí.
- Hồ sơ cũ giữ `registrations.feeSchedule`; hồ sơ chưa có `feeSchedule` được chốt bằng giá cũ ngay trước khi đổi.
- Cần bạn xác nhận: ghi chú thời điểm đóng (`dueNote`) đọc theo gói nên đổi thì hồ sơ cũ cũng hiện ghi chú mới (muốn giữ phải đổi schema); nhiều nhãn ghi "50% học phí đợt 2", chia khác 50/50 thì nhãn sai.

## Chặng 4 (11/12/2026, nhánh `feat/st09-lich-ly-thuyet`, HOÀN THÀNH, đã merge vào `main` ngày 11/12/2026)

Đã được duyệt đổi schema: bảng `theory_schedules`, migration `20261211000000_theory_schedules`.

- API: Admin xem, tạo, sửa, hủy (`/api/admin/theory-schedules`, không có xóa, ghi `audit_logs`); giáo viên chỉ thấy buổi mình dạy; học viên chỉ thấy lịch lớp mình, trừ hồ sơ bảo lưu hoặc đã nghỉ. Không trả danh sách học viên của lớp.
- Chống trùng giờ: giáo viên, lớp, phòng, lịch tập lái của học viên trong lớp; lịch thực hành cũng không đè lên buổi lý thuyết. Lớp đã có lịch lý thuyết thì không xóa được.
- Web: `/admin/theory-schedules`, thêm mục lý thuyết ở `/student/schedule` (menu đổi thành "Lịch học") và `/teacher/schedule`.
- Kiểm tra: `npm run build`, lint web sạch, lint API không có cảnh báo mới ở file thêm vào, 28 unit, 347 e2e API (Prisma giả).
- Neon (11/12/2026, bạn duyệt): đã áp `20261209230000_exam_result_retake_only` và `20261211000000_theory_schedules` bằng `prisma migrate deploy`; `migrate status`: 9 migration, schema khớp. Bảng mới có đủ ràng buộc, truy vấn lọc của API chạy được.
- Người dùng xác nhận build, lint, test và giao diện đã ổn (11/12/2026; e2e API 347/347, 12 bộ).
- Chưa làm: thử ràng buộc trùng giờ bằng dữ liệu thật (`check-constraints.mjs` cần database tạm).

### Lỗi còn lại, cần bạn xác nhận

1. Chưa có luồng chuyển học viên sang lớp khác; nếu làm thì phải rà trùng giờ với lịch tập lái đã xếp (xem mục 15/12/2026).
2. Chưa có điểm danh lý thuyết (yêu cầu dự ít nhất 70%: CHỜ XÁC MINH), lịch lặp hằng tuần, nhắc lịch.

## Checklist deploy (13/12/2026)

- [DEPLOY_CHECKLIST.md](DEPLOY_CHECKLIST.md): thêm bước nạp 600 câu, tạo Admin đầu tiên, khóa tài khoản TEST. Chỉ sửa tài liệu; các lệnh chưa chạy thử trên database trống.

## Ảnh giao diện (13/12/2026)

- Bản demo Đồ án 2: được dùng ảnh giấy phép miễn phí trên mạng; không lấy ảnh web mẫu. Ngày 13/12/2026 người dùng yêu cầu bỏ hết chữ "Ảnh minh họa" trên web. 7 ảnh Pexels, nguồn ở [ANH_MINH_HOA.md](ANH_MINH_HOA.md).

## Giao diện công khai mới (13/12/2026, nhánh `feat/giao-dien-moi`, đã duyệt và merge vào `main` ngày 13/12/2026)

- Kiểm tra ngày 13/12/2026: `npm run build` đạt, `npm run lint` không lỗi (18 cảnh báo ở API), `npm test` 28/28 đạt. `npm run test:e2e` đạt: API 347/347 (Prisma giả), Playwright 26/26 (dùng database thật, có ghi thêm `audit_logs`).

- Theo bố cục web mẫu người dùng gửi: header có menu xổ, trang chủ (ảnh trượt, dải số liệu, khóa học, so sánh hạng, 5 bước, khai giảng, DAT, form tư vấn, tin), `/thi-thu` (chọn hạng, chọn cách ôn), footer có bản đồ. Chỉ B và C1.
- Không làm: đánh giá học viên, tỉ lệ đậu, số tài khoản ngân hàng (chưa có dữ liệu thật). Cổng đăng nhập (admin, giáo viên, học viên) chỉ đổi theo màu chung.

## Thi thử khách và quyền lợi học viên (13/12/2026)

- Người dùng chốt lại (thay quyết định "giữ đăng nhập"): khách thi thử được nhưng không lưu lịch sử; học viên có thêm lộ trình theo bộ đề, câu hay sai, lịch sử, ôn theo chương.
- Khách: `/thi-thu/lam-bai`, dùng API `/api/exams/trial` sẵn có (10 lượt/phút mỗi IP). Tải lại trang là mất bài. Học viên vào đường này được chuyển về `/student/exams`.
- Học viên: lộ trình bộ đề ở `/student/exams` (tính từ lịch sử, BR21). Không đổi schema, API, phân quyền.
- Chưa kiểm tra trên trình duyệt: lộ trình bộ đề (tài khoản học viên TEST chưa được xếp lớp).

## Trang chi tiết khóa học, logo, Zalo (13/12/2026)

- `/khoa-hoc/hang-b`, `/hang-c1`: theo bố cục web mẫu (đầu trang hai cột, xem nhanh, điểm nổi bật, gói học phí, hồ sơ, quy trình, bản đồ, hỏi đáp). Số liệu lấy từ database; không có đánh giá Google, số tài khoản, 1 kèm 1.
- Logo: `apps/web/public/logo.svg` và `src/app/icon.svg` do AI vẽ tạm (V2 còn ghi "Chờ bổ sung"); Admin nhập `logo_url` thì web dùng logo đó.
- Zalo: chưa nhập Zalo riêng thì nút Zalo dùng số hotline (zalo.me/0813005590). Chưa thử nhắn tin thật.
- Cần bạn xác nhận: số 0813 005 590 có Zalo; logo tạm có dùng được không; các câu CHỜ XÁC MINH trên trang khóa học.

## Giao diện xanh da trời, đủ khối như web mẫu (13/12/2026)

- Màu chính xanh da trời `#0279b8` (người dùng chọn "Trời trong"; làm đậm nhẹ để đủ tương phản), áp cả web công khai lẫn các cổng.
- Trang chủ thêm: nhãn sao, dải số liệu, ảnh sân và xe, đội ngũ giáo viên, đánh giá, hỏi đáp, thanh toán an toàn, tin/hướng dẫn, nút đầu trang. `/hoi-dap`, `/lien-he` thêm câu hỏi dựng từ database, bản đồ, form tư vấn. 6 ảnh Pexels mới.
- **Dữ liệu mẫu** (không có thật): 5 giáo viên ngoài thầy Lê Trần Gia Huy, 6 lời đánh giá, "10 năm", "98%", "4,8/5". Người dùng chốt hiển thị không gắn nhãn. Nằm ở `apps/web/src/lib/demo.ts`; bản production tự ẩn trừ khi đặt `NEXT_PUBLIC_DEMO=1`.
- Không làm: hạng A1/A và tập lái xe máy (ngoài phạm vi), số tài khoản ngân hàng, phòng mô phỏng.


## Tối ưu tốc độ (13/12/2026)

- Web nhớ dữ liệu công khai (`/api/public/*`) 60 giây; ảnh xuất AVIF/WebP. Đo bản production trên máy này: trang trả đủ nội dung từ khoảng 1–2 giây xuống khoảng 0,01 giây; LCP trang chủ từ 2,2 giây xuống 0,18 giây.
- Đổi lại: quản trị sửa nội dung, học phí thì khách thấy chậm tối đa 60 giây.
- Chưa làm: cổng đăng nhập (dữ liệu riêng từng người, không nhớ tạm); thời gian thực tế còn tùy máy chủ và mạng khi deploy.

## Hiệu ứng và chuyển động (13/12/2026)

- Nút vào phòng thi ở `/thi-thu`: viền dày, đổi màu khi trỏ, lún khi bấm.
- Toàn web (chỉ CSS, không thêm thư viện): nút và thẻ nhấc lên, ảnh phóng nhẹ, gạch chân menu, đầu trang trượt vào, khối hiện dần khi cuộn (trình duyệt hỗ trợ), vòng sóng nút Zalo/gọi, ảnh trượt và đánh giá tự chạy 4,5 giây. Tất cả tắt khi máy bật giảm chuyển động.
- Logo khiên MH mới (vẽ tạm) và tắt cảnh báo "instant" trong `next.config.ts`.

## Trang làm bài của khách `/thi-thu/lam-bai` (13/12/2026)

- Bố cục mới theo ảnh người dùng gửi: thanh đầu trang chọn đề (ngẫu nhiên/bộ đề, B/C1), đường dẫn, 4 ô thông số đề, nút "Bắt đầu thi" hoặc lưới số đề, hỏi đáp nhanh, khối đăng ký. Số liệu lấy từ database. Lúc làm bài các phần này ẩn đi.

## Dọn tồn đọng không đổi schema (15/12/2026, nhánh `feat/don-dep-va-sua-loi-ton-dong`, chưa merge, chờ duyệt)

Không đổi schema, không thêm migration, không chạy seed hay lệnh ghi lên Neon.

- **Kiểm tra nền trước khi sửa** (`main`): build, lint, 28 unit, e2e API 347/347, Playwright 26/26 đều đạt.
- **Tìm tin không dấu** (`GET /api/public/posts?q=`): so khớp tiêu đề, tóm tắt, nội dung sau khi bỏ dấu và hạ chữ thường (`apps/api/src/cong-khai/bo-dau.ts`); "duong bo" ra "đường bộ", "đợt" cũng ra. Có từ khóa thì API tải mọi bài đã đăng rồi lọc ở bộ nhớ (tối đa 50 kết quả, không trả nội dung bài); muốn nhiều bài thì cần cột hoặc chỉ mục `unaccent` (phải đổi schema). Thêm 3 unit và 2 e2e.
- **Lint API: 18 cảnh báo xuống 0.** 17 cảnh báo `no-misused-spread` (trải DTO là class) đổi sang `Object.assign({}, dto)` hoặc `chupJson(dto)` (`apps/api/src/chup-json.ts`) cho dữ liệu ghi nhật ký; 1 cảnh báo template literal ở `nhac-nho.service.ts`. Không dùng `eslint-disable`.
- **`docs/DANH_SACH_CHO_XAC_MINH.md`**: 12 chỗ gắn nhãn CHỜ XÁC MINH trên web kèm file, dòng, nguyên văn.
- **Rà script deploy** (không chạy được: máy không có PostgreSQL cục bộ, và không chạy lên Neon). Đọc `import_600_questions.sql`: 3.066 câu lệnh, nháy và ngoặc cân bằng, khớp cột `schema.prisma`, 600 câu id duy nhất, 60 điểm liệt, mỗi câu đúng 1 đáp án đúng, 318 file ảnh đều có. Đọc `seed.ts`: thứ tự bước trong DEPLOY_CHECKLIST khớp logic (câu TEST id nhỏ hơn 1001 bị tắt, seed lần hai tạo cấu hình đề và bộ đề). Không thấy lỗi; chưa chạy thật.
- **`docs/SRS.md`**: đặc tả yêu cầu phần mềm (phạm vi, 5 vai trò, chức năng theo phân hệ, phi chức năng, dữ liệu, mục chưa chốt).
- **Chuyển lớp: không làm được theo yêu cầu.** Không có luồng nào đổi lớp của học viên; `enrollments.classId` chỉ được gán lúc ghi danh (`tuyen-sinh.controller.ts`, `ghiDanh`), và lúc đó học viên chưa có lịch tập lái. Dòng chú thích `shortcut` ở `lich-ly-thuyet.controller.ts` nói về luồng chưa tồn tại. Muốn có thì phải thêm chức năng mới (ai được đổi, tiến độ và phân công giữ thế nào): cần bạn quyết.
- **Kiểm tra cuối** (nhánh này): `npm run build` đạt; `npm run lint` 0 cảnh báo, 0 lỗi (API và web); 31 unit đạt; e2e API 349/349 (12 bộ, Prisma giả); Playwright 26/26 (dùng database thật, ghi thêm `audit_logs`).
- **Cần bạn duyệt:** merge nhánh; thêm chức năng chuyển lớp (và rà trùng giờ); cho phép xếp tài khoản học viên TEST vào lớp trên Neon để thử lộ trình bộ đề; chạy thử script deploy trên database trống (cần PostgreSQL cục bộ hoặc nhánh Neon tạm).


## Nghiệm thu, bảng chốt, kiểm toán deploy, hồ sơ đồ án (15/12/2026, nhánh `feat/don-dep-va-sua-loi-ton-dong`, chưa merge, chờ duyệt)

Không đổi schema, không thêm migration, không chạy gì lên Neon ngoài e2e Playwright vốn có (ghi thêm `audit_logs`).

- **Kiểm tra lại** (nhánh này): `npm run build` đạt; `npm run lint` 0 lỗi, 0 cảnh báo; 31 unit (7 bộ); e2e API 349/349 (12 bộ); Playwright 26/26. Build production riêng: `next build` với `NODE_ENV=production`, không đặt `NEXT_PUBLIC_DEMO`, và `nest build` với môi trường rỗng đều đạt.
- **Lộ trình bộ đề của học viên:** truy vết bằng đồ thị mã nguồn: `student/exams/page.tsx` (`LoTrinhThi`, `exam-start.tsx`) lấy `student/exams` và tổng quan đề từ API; trạng thái đề tính ở web từ lịch sử (BR21). Kịch bản trình duyệt `apps/web/e2e/lo-trinh-bo-de.spec.ts` đã soạn, **bỏ qua mặc định** (cần `E2E_LO_TRINH=1` và học viên TEST đã xếp lớp), chưa chạy.
- **`docs/BANG_CHOT_NGHIEP_VU.md`:** phần A có 6 mục (điểm danh lý thuyết 70%, `payment_receipts`, quyền CONSULTANT xem học phí, nhà cung cấp DAT, tách chương theo hạng, chặn đăng ký khi đủ sĩ số) kèm bảng/tệp bị ảnh hưởng và phương án; phát hiện: tách chương theo hạng và chặn sĩ số **không cần đổi schema** (`learning_modules.licenseClassCode` đã nullable, `intakes.capacity` đã có). Phần B liệt kê tệp logo, ảnh, `demo.ts`, hotline, email, Facebook, Zalo cần thay.
- **Kiểm toán deploy:** dữ liệu mẫu `demo.ts` tự ẩn ở production (không còn trong trang dựng sẵn và gói trình duyệt); `SEED_TEST_PASSWORD` chỉ ở `seed.ts` và e2e; `.env.example` đủ biến, không có giá trị thật. Thêm `scripts/khoa-tai-khoan-test.mjs` (mặc định xem trước, `--apply` mới khóa, từ chối khi chưa có Admin thật, không đọc `.env`); mới thử với địa chỉ giả, chưa chạy lên Neon. Hướng dẫn: `docs/HUONG_DAN_DEPLOY_THUC_TE.md`.
- **Hồ sơ đồ án:** `docs/BAO_CAO_DO_AN_2.md` (5 chương, số liệu lấy từ mã và kết quả test trên; còn tên sinh viên, tài liệu tham khảo, các chỗ `[CHÈN HÌNH CHỤP MÀN HÌNH: ...]`), `docs/SLIDE_BAO_VE_DO_AN_2.md` (17 slide, có lời thuyết trình).
- **Cần bạn duyệt:** (1) merge nhánh vào `main`; (2) chạy kịch bản lộ trình bộ đề trên Neon (xếp học viên TEST vào lớp); (3) chọn các mục trong `BANG_CHOT_NGHIEP_VU.md` để đổi schema.

## Sửa giao diện theo góp ý (15/12/2026, nhánh `feat/sua-giao-dien-1512`, chưa merge, chờ duyệt)

Không đổi schema, API, migration.

- Đăng nhập: khung bo tròn có viền, thêm khối "Sau khi đăng nhập bạn vào đâu?" (học viên, giáo viên, quản trị/tư vấn/kế toán). Theo `trangChuCua`: ADMIN, CONSULTANT, ACCOUNTANT cùng vào `/admin`.
- `/huong-dan-ho-so`: giấy tờ, độ tuổi, các bước dạng thẻ lớn căn giữa.
- `/tin-tuc`: thêm 5 liên kết báo ngoài về thi lái xe mới (`apps/web/src/lib/tin-ngoai.ts`: VOV, Tiền Phong x2, Báo Lào Cai, VietnamPlus). Tìm trên mạng, chỉ ghi tiêu đề và nguồn; **chưa kiểm ngày đăng từng bài** nên chưa ghi "mới nhất" hay ngày.
- Người dùng xác nhận các mục CHỜ XÁC MINH trên web đều đúng: đã gỡ nhãn `Pending` ở mọi trang (quy định mới, thi thử, so sánh hạng, trang khóa học, hướng dẫn hồ sơ) và sửa test smoke tương ứng. Phần C của `DANH_SACH_CHO_XAC_MINH.md` (nghiệp vụ) vẫn chưa chốt.
- Phòng thi (khách và học viên): câu hỏi bên trái, bảng câu hỏi và nút nộp bài bên phải (màn hình rộng). Sau khi nộp: nút "Về trang chủ" và "Thi lại" (khách thi lại đúng đề hoặc kiểu đề vừa làm; học viên về `/student` hoặc `/student/exams`).
- Kiểm tra: lint 0 cảnh báo, build đạt, Playwright 26/26 (1 kịch bản lộ trình bỏ qua mặc định); đã xem thử phòng thi khách trên trình duyệt. Chưa chạy lại unit và e2e API (không đổi API).

## Nút kết quả lên trên, hiệu ứng nút Nộp bài (15/12/2026, nhánh `feat/nut-ket-qua-len-tren`, chưa merge)

- Trang kết quả thi (khách và học viên): nút "Về trang chủ" và "Thi lại" đặt phía trên bảng kết quả.
- Nút "Nộp bài" trong phòng thi: khi trỏ chuột nền đổi xanh đậm, chữ vàng, nút nhấc lên có bóng, chữ phóng nhẹ; tắt khi máy bật giảm chuyển động. Chỉ sửa CSS/JSX, lint và tsc sạch, smoke Playwright 17/17.

## Nút Zalo đầu trang (15/12/2026, nhánh `feat/nut-zalo-dau-trang`, chưa merge)

- Trang chủ, khu đầu trang: bỏ nút "Gọi" và "Nhắn Zalo" cạnh "Đăng ký học" (các trang khác như trang khóa học, so sánh hạng vẫn giữ nút của chúng).
- Nút góc phải đầu trang đổi từ khung "Điện thoại / Zalo" sang nút Zalo xanh: huy hiệu tròn "Zalo" đè lên mép trái, số hotline hiện cạnh bên, bấm mở zalo.me. Huy hiệu là chữ "Zalo" vẽ bằng CSS, chưa phải logo/ảnh Zalo thật (người dùng cần cung cấp nếu muốn). Nút gọi nổi ở góc dưới phải vẫn còn.

## Nút Đăng nhập đầu trang (15/12/2026, nhánh `feat/nut-dang-nhap-dau-trang`, chưa merge)

- Nút vàng ở đầu trang đổi từ "Đăng ký học" thành "Đăng nhập" (về `/login`); bỏ link "Đăng nhập" cũ ở dải xanh trên cùng. Đăng ký học vẫn có ở nút trên trang chủ và menu.

## Đổi ảnh trùng trang chủ (15/12/2026, nhánh `feat/doi-anh-trung`, chưa merge)

- Ảnh cô gái áo dài (`nuAoDai`) xuất hiện hai lần trên trang chủ (ảnh trượt đầu trang và khối "Học lái xe ô tô ở Minh Huy"). Khối thứ hai đổi sang ảnh `namXeCo` (người lái trong xe cổ, chưa dùng ở trang chủ). Ảnh trượt đầu trang giữ nguyên.

## Tin về đào tạo lái xe, ảnh trượt 3 giây (15/12/2026, nhánh `feat/tin-day-lai-va-anh-3s`, chưa merge)

- `/tin-tuc`: thêm khối "Tin báo chí về đào tạo và học lái xe" với 5 liên kết ngoài (Bộ Xây dựng, Báo Nhân Dân, Cổng thông tin Hà Tĩnh, Báo Mới, Báo Hà Tĩnh), trong `apps/web/src/lib/tin-ngoai.ts` (`TIN_DAY_LAI`). Chỉ ghi tiêu đề và nguồn, không chép nội dung hay ảnh; chưa mở từng bài để kiểm nội dung và ngày đăng.
- Ảnh trượt đầu trang chủ tự chuyển mỗi 3 giây (`Carousel` có thêm tham số `interval`, mặc định vẫn 4,5 giây cho đội ngũ giáo viên và đánh giá). Dừng khi trỏ chuột hoặc máy bật giảm chuyển động.

- Cảnh báo hydration ở chế độ dev ("className ... mdl-js"): do tiện ích trình duyệt của người dùng thêm class `mdl-js` vào thẻ `<html>`, không phải mã của dự án (không có chuỗi này trong `apps/web`). Thêm `suppressHydrationWarning` cho `<html>` ở `layout.tsx` để hết cảnh báo; chỉ bỏ qua lệch thuộc tính của chính thẻ đó.

## Tin về đào tạo lái xe chuyển vào "Bài mới nhất" (15/12/2026, nhánh `feat/tin-vao-bai-moi-nhat`, chưa merge)

- `/tin-tuc`: bỏ khối riêng "Tin báo chí về đào tạo và học lái xe". 5 bài đó (`TIN_DAY_LAI`) hiện thành ô chữ nhật ngay trong "Bài mới nhất", thay dòng "Chưa có bài viết nào." Khi có bài đăng thật trong CSDL thì hiện bài thật; khi tìm kiếm không có kết quả vẫn báo "Không tìm thấy bài viết phù hợp." Khối "Tin báo chí về thi lái xe mới" giữ nguyên.
- Thanh tìm kiếm ở `/tin-tuc` căn giữa và rộng bằng các ô bài viết (`max-w-3xl`), nhánh `feat/thanh-tim-tin-tuc`.

## Nạp 49 học viên khóa 231, 232, 234 lên Neon (15/12/2026, nhánh `main`, chưa commit)

- Script `scripts/import-hoc-vien-khoa-231-232-234.mjs` (chạy `node --env-file=apps/api/.env scripts/import-hoc-vien-khoa-231-232-234.mjs`, chạy lại nhiều lần không sinh trùng; đã chạy lần 3 báo 0 bản ghi mới). Không sửa schema, không migration.
- Đã tạo: 5 đợt khai giảng (trạng thái `CLOSED`), 5 lớp `K231-B` (13), `K232-B` (4), `K232-C1` (6), `K234-B` (12), `K234-C1` (14), 49 tài khoản `STUDENT`, 49 hồ sơ (`ASSIGNED`), 49 ghi danh (`STUDYING`). Mật khẩu = `SEED_TEST_PASSWORD`, danh sách: [DANH_SACH_TAI_KHOAN_HOC_VIEN.md](DANH_SACH_TAI_KHOAN_HOC_VIEN.md).
- Ánh xạ hạng: B tự động và B01 → gói B số tự động; B số sàn → B số sàn; C1 và "nâng hạng B2 lên C" (Lâm Hoài Nam, ghi chú trong hồ sơ) → C1 số sàn (BR23).
- Email theo dạng `ten_hodem_namsinh@gmail.com` (dấu `_` như seed TEST nên không trùng Gmail thật, hợp BR09). SĐT giả lập `0900000001` đến `0900000049`.
- Chỉ có năm sinh nên `registrations` (bắt buộc đủ trường) dùng **giá trị tạm [TEST]**: ngày sinh 01/01/năm sinh, CCCD `TEST-<mã hồ sơ>`, địa chỉ "[TEST] Chưa cập nhật". `.env` chưa có `NATIONAL_ID_ENC_KEY` và `NATIONAL_ID_HMAC_KEY` nên CCCD tạm mã hóa bằng khóa dùng một lần, không giải mã được (web vẫn mở hồ sơ, chỉ không hiện CCCD).
- (Đã xử lý ở mục dưới) Giáo viên Đỗ Tấn Huỳnh đã có tài khoản và 4 học viên đã được phân công.
- Chưa làm: học phí/thanh toán của 49 hồ sơ (chưa có `payments`), nên điều kiện dự thi "đã đóng đủ học phí" chưa đạt; trạng thái đào tạo để `STUDYING` cho cả 3 khóa dù đã qua ngày kết thúc.
- Cần người dùng xác nhận: (1) dữ liệu thật ngày sinh, CCCD, địa chỉ; (2) đặt hai khóa CCCD trong `.env`; (3) tạo tài khoản GV Đỗ Tấn Huỳnh; (4) trạng thái đào tạo và học phí thực tế của từng học viên.

## Tài khoản giáo viên Đỗ Tấn Huỳnh và phân công 4 học viên (15/12/2026, nhánh `feat/nap-hoc-vien-khoa-231-232-234`)

- Script `scripts/import-giao-vien-va-gan-hoc-vien.mjs` (idempotent, đã chạy 2 lần trên Neon): tạo `User` TEACHER `do_tan_huynh@minhhuy.test` + `teacher_profiles`, mật khẩu `SEED_TEST_PASSWORD`; phân công (`teacher_assignments`) Nguyễn Quốc Luân, Lê Hoàng Yên, Trần Chí Cường, Phạm Văn Thịnh; mỗi người 1 lịch thực hành mẫu `[TEST]` (21 đến 24/12/2026, chưa gán xe). Không sửa schema.
- Kiểm chứng: 1 giáo viên hoạt động, 4 phân công đang mở, 4 lịch mẫu, 49 học viên có lớp. Chưa thử trên trình duyệt.
- Danh sách tài khoản: mục đầu [DANH_SACH_TAI_KHOAN_HOC_VIEN.md](DANH_SACH_TAI_KHOAN_HOC_VIEN.md). Ghi chú "chưa có tài khoản GV" trong DB đã được sửa thành "đã phân công" (15/12/2026).

## Sửa 2 lỗi từ Playwright, xuất báo cáo Word (15/12/2026, nhánh `feat/nap-hoc-vien-khoa-231-232-234`)

- Lỗi 500 khi nộp bài thi (`POST /api/student/exams/:id/submit`): nguyên nhân là transaction chạy 30–35 lệnh `update` nối tiếp, mỗi lệnh tới Neon mất khoảng 0,4 giây, tổng vượt 5 giây mặc định của Prisma (P2028). Đã gộp thành một lệnh SQL `UPDATE ... FROM unnest(...)` kèm `timeout: 30000`. Đo trên Neon (rollback): 30 dòng trong 1,4 giây. Test `exams.e2e-spec.ts` kiểm tra đáp án từng câu được lưu.
- Trang `/teacher/students` crash `reading 'done'`: API `GET /api/teacher/students` trả khóa `tinhLyThuyet` nhưng web (`StudentRow`) đọc `theory`. Đã đổi API thành `theory`; test e2e kiểm tra khóa này. Giáo viên vẫn chỉ thấy học viên được phân công (test cũ giữ nguyên).
- Ghi chú 4 học viên trong DB đã sửa; `docs/BAO_CAO_DO_AN_2.md` đã điền thông tin sinh viên và ảnh.
- `scripts/xuat-bao-cao-word.py` đã sửa lỗi gặp chữ dạng `[ĐIỀN]`, xuất `docs/BAO_CAO_DO_AN_2.docx` được 14/16 ảnh. Thiếu `hv-04-ket-qua-thi-thu.png` (HV-2) và `gv-02-danh-sach-hoc-vien.png` (GV-1): chờ Antigravity chụp rồi chạy lại script. Mở Word, bấm chuột phải Mục lục, chọn Update Field.
- Kiểm thử: build, lint, `npm test` (31), API e2e (349) đều đạt.

## Chốt báo cáo Word, rà soát sửa `question.tsx` (15/12/2026, nhánh `feat/xuat-bao-cao-word`)

- `apps/web/src/components/student/question.tsx` (Antigravity sửa): ô chọn khi không có `onPick` (xem lại bài) nay `readOnly` và không gắn `onChange`, tránh cảnh báo React; luồng làm bài không đổi. Build, lint (0 cảnh báo), `npm test` (31), API e2e (349) đều đạt.
- `docs/BAO_CAO_DO_AN_2.md`: gắn đủ 17 ảnh (thêm Hình 5 `hv-05-hoc-ly-thuyet`, đánh số lại đến Hình 17). `docs/BAO_CAO_DO_AN_2.docx` xuất đủ 17 ảnh; ảnh nằm trong `docs/screenshots/` (đã đưa vào Git). Trong Word: chuột phải Mục lục, Update Field.
- Ghi chú 4 học viên trong DB không còn câu "chưa có tài khoản giáo viên" (kiểm tra 0 bản ghi). Hai nhánh `feat/don-dep-va-sua-loi-ton-dong` và `feat/nap-hoc-vien-khoa-231-232-234` đã nằm trong `main` từ trước, không có conflict.
- Còn thiếu: tên Giảng viên hướng dẫn (bìa báo cáo còn `[ĐIỀN]`).

## Đăng nhập chọn vai trò (15/12/2026, nhánh `feat/dang-nhap-chon-vai-tro`, chưa merge)

- Form `/login` có 3 nút chọn bắt buộc: Học viên, Giáo viên, Quản trị (Quản trị gồm ADMIN, CONSULTANT, ACCOUNTANT). `POST /api/auth/login` nhận thêm `portal` (`STUDENT|TEACHER|STAFF`, tùy chọn).
- Đúng tài khoản nhưng chọn sai vai trò: 403 "Tài khoản này không thuộc vai trò đã chọn", không tạo phiên. Sai email hoặc mật khẩu: vẫn 401 chung như cũ. Giá trị `portal` lạ: 400. Không đổi schema.
- Test: API e2e 350 đạt (thêm ca đúng/sai vai trò, không có cookie khi sai); Playwright `auth.spec.ts` 7 đạt (thêm ca chọn sai vai trò). Ba spec cũ (`auth`, `admissions`, `lo-trinh-bo-de`) đã thêm bước chọn vai trò.
- Cần Antigravity sửa: `apps/web/e2e/test-hoc-vien-giao-vien.spec.ts` và `chup-anh-bao-cao-con-lai.spec.ts` (chưa commit) phải chọn vai trò trước khi bấm Đăng nhập, nếu không form không gửi đi.

## Đặt lại mật khẩu mọi tài khoản test (15/12/2026, nhánh `feat/dat-mat-khau-test`)

- Theo yêu cầu chủ dự án, cả 55 tài khoản trong DB (đều là tài khoản test) được đặt cùng một mật khẩu bằng `scripts/dat-mat-khau-tat-ca-tai-khoan.mjs` (mật khẩu truyền qua biến `MAT_KHAU_MOI`, không ghi vào code). Đã kiểm lại: 55/55 khớp.
- Hệ quả: `SEED_TEST_PASSWORD` trong `.env` không còn là mật khẩu thật của DB. Playwright (`apps/web/e2e`) đăng nhập bằng biến này sẽ sai mật khẩu cho tới khi chủ dự án đặt `SEED_TEST_PASSWORD` trùng mật khẩu mới.
- Phải đổi sang mật khẩu mạnh, hoặc chạy lại script với mật khẩu khác, trước khi dùng dữ liệu thật hoặc deploy.

## Tối ưu tốc độ API, menu bên trái nổi bật (15/12/2026, nhánh `feat/toi-uu-toc-do-menu`, đã merge `main`)

- Đo thực tế: DB Neon ở `us-east-2` (Ohio), máy dev ở Việt Nam, mỗi truy vấn mất khoảng 0,35–0,6 giây. Prisma chạy mỗi quan hệ lồng nhau thành một truy vấn riêng (không bật `relationJoins`): một `findMany` của `student/overview` = 11 truy vấn, 6,4 giây.
- Đã làm: (1) `JwtStrategy` nhớ tài khoản 15 giây trong bộ nhớ, xóa ngay khi Admin khóa/đặt lại mật khẩu hoặc người dùng đổi mật khẩu; `auth/me` từ 0,3–0,6 giây còn 0,002 giây, và mọi request sau đó bớt một lượt gọi DB. Tắt khi chạy test. (2) `PrismaService` nối DB sẵn lúc khởi động.
- Đã duyệt và làm thêm: bật `previewFeatures = ["relationJoins"]` trong `generator client` (không đổi model/cột, không migration), `student/overview` và `student/theory` dùng `relationLoadStrategy: 'join'`, gom truy vấn độc lập vào `Promise.all` (đếm bài và buổi thực hành của mọi ghi danh chỉ còn 1 truy vấn thay vì mỗi ghi danh một truy vấn). Danh mục bài lý thuyết theo hạng nhớ 45 giây trong tiến trình (`hoc-vien/danh-muc-bai-hoc.ts`), tự xóa khi Admin thêm/sửa chương, bài học hoặc nhập CSV; tắt khi chạy test. Giới hạn: chạy nhiều bản API thì bản khác có thể chậm tối đa 45 giây.
- Đo lại (API chạy cục bộ, DB Ohio): `student/overview` từ 3,5–6,5 giây còn khoảng 0,5–0,6 giây (lần đầu sau khởi động ~6,7 giây do mở kết nối); `student/theory` từ 1,6–3,6 giây còn khoảng 0,26 giây khi cache có sẵn. Vẫn chưa đạt 0,1 giây vì mỗi vòng tới DB ở Mỹ mất khoảng 0,25–0,4 giây. Muốn xuống gần 0,1 giây cần dời Neon sang Singapore (`aws-ap-southeast-1`); chủ dự án hoãn việc này.
- Menu trái (`menu-chuc-nang.tsx`): khối nền sáng có viền, mục đang mở đổi trắng chữ xanh đậm kèm vạch vàng bên trái, chữ đậm hơn, cố định khi cuộn trên máy tính.
- Kiểm thử: build, lint (0 cảnh báo), `npm test` (31), API e2e (350) đều đạt. Test `student-teacher` đổi mock sang `learningModule.findMany` cho khớp danh mục.

## Chuyển database sang Neon Singapore (15/12/2026)

- Chủ dự án đổi `DATABASE_URL` sang project Neon mới ở `ap-southeast-1` (Singapore); không mở `.env`, không sửa `schema.prisma`, không thêm migration.
- Đã chạy trên DB mới, theo thứ tự: `prisma generate`, `prisma migrate deploy` (mọi migration đã áp); `prisma/seed.ts` (hạng, gói, đợt đóng, mốc DAT, thiết lập, 5 tài khoản TEST, 30 câu `[TEST]`); `scripts/data/import_600_questions.sql` (600 câu); `prisma/seed.ts` lần hai (cấu hình đề, B 20 đề, C1 18 đề, không còn dòng "Bỏ qua bộ đề"); `import-hoc-vien-khoa-231-232-234.mjs` (49 học viên, 5 lớp: K231-B 13, K232-B 4, K232-C1 6, K234-B 12, K234-C1 14); `import-giao-vien-va-gan-hoc-vien.mjs` (giáo viên Đỗ Tấn Huỳnh, 4 học viên được phân công, 4 lịch mẫu).
- Đo thời gian (API chạy cục bộ, DB Singapore, đăng nhập học viên TEST, 6 lần mỗi API): `student/overview` lần đầu 1266 ms (kết nối nguội), các lần sau 103–158 ms; `student/theory` lần đầu 156 ms, các lần sau 50–101 ms. Trước đó trên DB Ohio: `overview` khoảng 0,5–0,6 giây. Chưa gồm độ trễ mạng từ trình duyệt qua Vercel/Render.
- Lưu ý: seed lần hai chạy khi `.env` còn `SEED_TEST_PASSWORD` (checklist ghi là không đặt); không ảnh hưởng vì 5 tài khoản TEST đã tồn tại. DB mới được tạo bằng `SEED_TEST_PASSWORD` hiện tại, nên mật khẩu mọi tài khoản test trên DB này là giá trị đó (đoạn "Đặt lại mật khẩu" ở trên áp dụng cho DB Ohio cũ).
- Cần chủ dự án xác nhận: DB Ohio cũ giữ làm sao lưu hay xóa; đổi sang mật khẩu mạnh và khóa tài khoản test (`scripts/khoa-tai-khoan-test.mjs`) trước khi dùng dữ liệu thật hoặc deploy.
- **Chép dữ liệu Ohio sang Singapore (15/12/2026)**: `audit_logs` có trigger chặn xóa/TRUNCATE nên không xóa sạch từng bảng được. Với sự đồng ý của chủ dự án, đã `DROP SCHEMA public CASCADE`, tạo lại schema, chạy `prisma migrate deploy` (tạo lại bảng và trigger), rồi chạy `scripts/chep-du-lieu-ohio-sang-singapore.mjs` (đọc `OLD_DATABASE_URL` chỉ đọc, ghi vào `DATABASE_URL`, không seed). Mọi bảng khớp số dòng với Ohio (script `assert`). Lần chạy đầu báo không tới được Ohio (endpoint pooler đang ngủ), chạy lại thì được. Dữ liệu seed/import đã nạp trước đó trên Singapore được thay bằng nguyên bản Ohio, nên mật khẩu tài khoản là của Ohio, không còn là `SEED_TEST_PASSWORD` hiện tại. Cần xóa dòng `OLD_DATABASE_URL` khỏi `.env` khi không dùng nữa.

## Database cục bộ PostgreSQL (DBngin) (15/12/2026)

- `DATABASE_URL` trỏ `localhost:5432/minh_huy`. Đã chạy `prisma generate`, `prisma migrate deploy`, seed, `import_600_questions.sql`, seed lần hai (B 20 đề, C1 18 đề), `import-hoc-vien-khoa-231-232-234.mjs` (49 học viên), `import-giao-vien-va-gan-hoc-vien.mjs` (giáo viên Đỗ Tấn Huỳnh, 4 học viên, 4 lịch mẫu).
- Số bản ghi: 55 tài khoản (50 học viên, 2 giáo viên), 600 câu đang dùng, 1.944 đáp án.
- Đo `student/overview` 5–6 ms (lần đầu 30 ms), `student/theory` 2–3 ms (lần đầu 4 ms), API chạy cục bộ, DB cục bộ.
- Lưu ý: DB cục bộ là dữ liệu seed/import, không có dữ liệu chép từ Ohio/Singapore. Mật khẩu tài khoản test là `SEED_TEST_PASSWORD` trong `.env`.
- **Chép Neon sang DB cục bộ (15/12/2026)**: `pg_dump -Fc` từ `NEON_BACKUP_URL` (Neon Singapore) rồi `pg_restore --clean --if-exists --no-owner --no-acl` vào `localhost:5432/minh_huy`, ghi đè DB cục bộ dựng bằng seed. File dump tạm đã xóa. Kết quả: 9 dòng `_prisma_migrations`, 600 câu đang dùng, 38 đề, 50 học viên, 2 giáo viên, 55 tài khoản. Tài khoản mang mật khẩu của Neon nên `SEED_TEST_PASSWORD` hiện tại không đăng nhập được (401); chưa đo được `student/overview` có đăng nhập. `pg_dump`/`pg_restore` không nhận `?schema=public` trong URL, phải bỏ tham số này khi chạy.
- Sau đó đã đặt lại mật khẩu 55 tài khoản trên DB cục bộ về `SEED_TEST_PASSWORD` (`dat-mat-khau-tat-ca-tai-khoan.mjs`). Đăng nhập học viên TEST: 200. Đo (API và DB cục bộ, 6 lần): `student/overview` 29 ms lần đầu, 5–6 ms các lần sau; `student/theory` 4 ms lần đầu, 2 ms các lần sau.

## Tối ưu tốc độ dev (15/12/2026)
- `next.config.ts`: `onDemandEntries` giữ trang đã biên dịch 15 phút (tối đa 10 trang), `experimental.staleTimes` dynamic 30s / static 180s, `optimizePackageImports: ["recharts"]` (web không dùng thư viện icon/date). `next dev` của Next 16 đã mặc định Turbopack nên giữ nguyên lệnh.
- `menu-chuc-nang.tsx`: `router.prefetch` khi rê chuột hoặc focus vào mục menu.
- `loading.tsx` đã có sẵn ở student/teacher/admin; mọi chỗ ghi dữ liệu phía client đã gọi `router.refresh()` (rà lại, không thiếu).
- Rà waterfall: các trang web và controller API đã dùng `Promise.all` từ đợt trước; chỗ còn tuần tự (audit-logs, tab payments) là phụ thuộc dữ liệu hoặc mỗi tab một truy vấn nên giữ.
- Chưa đo thời gian dev thực tế; cần người dùng chạy `npm run dev` kiểm tra cảm nhận.

## Sửa menu trái chậm ~330 ms (15/12/2026)

- Nguyên nhân (đo trên bản production, tài khoản học viên): API 6–20 ms, server trả trang ~50 ms, nhưng nội dung chỉ hiện sau ~330 ms ở mọi mục menu. Do `loading.tsx` hiện khung chờ và React giữ khung chờ tối thiểu ~300 ms trước khi hiện nội dung.
- Đã xóa `loading.tsx` của `student`, `teacher`, `admin`, `account` (đính chính dòng "loading.tsx đã có sẵn" ở mục trên). Chuyển trang giữ trang cũ đến khi trang mới sẵn sàng; khung chờ trong `KhungCong` vẫn dùng cho lần tải đầu. Đo lại học viên: 23–51 ms mỗi mục (trước ~330 ms).
- `components/portal/shell.tsx`: tách sidebar (`ThanhBen`) và kiểm tra quyền (`KiemTraQuyen`) khỏi nội dung, tải song song; nội dung không chờ lượt `auth/me` của khung.
- 13 trang `app/student` bỏ `await yeuCauDangNhap("STUDENT")` thừa (khung vẫn kiểm tra vai trò, API vẫn kiểm tra quyền từng bản ghi); `dashboard`, `profile` giữ vì cần tên.
- Kiểm tra: `tsc`, `eslint` (shell, student), `next build` sạch. Chưa chạy `npm test`, Playwright; chưa đo lại teacher/admin/account.
- Lưu ý: học viên gõ thẳng URL trang không đúng vai trò (vd giáo viên vào `/student/...`) có thể thấy lỗi 403 thay vì chuyển trang; dữ liệu vẫn bị API chặn. Cần xác nhận có chấp nhận hay muốn xử lý.

## Khóa tính năng tới khi đóng Đợt 1 + Kế toán ghi nhận thu lẻ (16/12/2026, nhánh `feat/kich-hoat-hoc-vien-theo-hoc-phi`)

- Quy tắc: [BUSINESS_RULES.md](BUSINESS_RULES.md) BR27, BR28. `schema.prisma` không đổi. **Có 1 migration mới** `20261216090000_cho_thu_le_nhieu_lan`: bỏ chỉ mục duy nhất `payments_one_paid_cash` (viết tay ở migration `design_v2`) vì nó chặn phiếu thu quầy thứ hai cho cùng một đợt (thu lẻ báo 500). Phát hiện khi chạy Playwright trên DB thật; API e2e dùng Prisma giả nên không bắt được. Đã áp dụng lên DB local bằng `prisma migrate deploy`; Neon không còn dùng (quyết định 16/12/2026), nên không cần áp dụng lên Neon.
- Backend: `xac-thuc/kich-hoat.ts` (`KichHoatService`, guard toàn cục `BaoVeKichHoat`: học viên chưa kích hoạt chỉ vào `/api/auth`, `/api/payments`, `/api/notifications`, còn lại 403 `ACCOUNT_PENDING_ACTIVATION`); `GET /api/auth/me` thêm `daKichHoat` cho học viên. `balance()` cộng dồn tiền theo đợt (thêm `paidAmount`), thêm `daKichHoat`, `soTienThuTay`. `POST /api/admin/payments/cash` nhận `amount`, `method`, `receiptCode`, `paidDate`, `note`; thêm `POST /api/admin/payments/cash/:id/cancel` (lý do bắt buộc). Webhook PayOS, thu quầy, hủy phiếu đều xóa nhớ bằng `xoaNhoNguoiDung` sau khi ghi xong. `/teacher/students` ẩn học viên chưa kích hoạt; Admin tạo lịch thực hành bị chặn với học viên chưa kích hoạt.
- Web: `lib/session.ts` gặp 403 `ACCOUNT_PENDING_ACTIVATION` thì chuyển `/student/payments`; menu học viên chỉ còn Học phí, Đổi mật khẩu; banner chờ kích hoạt; admin có form thu tiền (số tiền, phương thức, mã phiếu, ngày, ghi chú) và nút hủy phiếu.
- Test: unit thêm 3 ca (đóng lẻ, mốc kích hoạt, thu tay); API e2e thêm khối "khóa tính năng tới khi đóng đủ đợt 1" (7 ca) và 1 ca giáo viên; các spec e2e cũ dùng `test/kich-hoat-gia.ts` (coi học viên đã kích hoạt) để không đổi nội dung kiểm tra.
- Web: `menu-chuc-nang.tsx` nhận `khoa`: học viên chờ kích hoạt mở trang ngoài menu (kể cả trang không gọi API như `/student/theory` khi chưa tìm) được đưa về Học phí. Trước đó trang này vẫn hiện khung tìm kiếm.
- Script `scripts/kich-hoat-hoc-vien-test.mjs` ghi thu Đợt 1 (mã `TEST-KICH-HOAT`) cho học viên TEST (`@minhhuy.test`, hồ sơ `IMP-K...`), idempotent. **Đã chạy trên DB local** (49 hồ sơ); Neon không còn dùng.
- DB local (16/12/2026): đặt lại mật khẩu về `SEED_TEST_PASSWORD` cho 5 tài khoản `@minhhuy.test`, `test_hocvien@gmail.com`, một tài khoản học viên thật (đã ẩn, không đưa vào Git); spec Playwright mới hủy/ghi phiếu thu của học viên `TEST_STUDENT_EMAIL` (có audit log).
- `test_hocvien@gmail.com` (seed) không có hồ sơ đăng ký nên luôn chờ kích hoạt. `auth.spec.ts` nay kiểm tài khoản này bị đưa về Học phí; ca "câu hay sai, lịch sử" dùng `TEST_STUDENT_EMAIL` (học viên đã đóng Đợt 1).
- Playwright mới `apps/web/e2e/kich-hoat-hoc-vien.spec.ts` (3 ca): học viên chờ kích hoạt về Học phí + banner, `/student/theory`, `/student/exams`, `/student/dashboard` bị đẩy về Học phí; Admin thu thiếu qua form, công nợ giảm đúng, vẫn chờ; thu đủ Đợt 1, học viên đăng nhập lại vào được `/student/theory`. Chạy: `TEST_STUDENT_EMAIL=... npm run test:e2e -w web`.
- Giới hạn đăng nhập (5 lần/phút mỗi tài khoản, 20 lần/phút mỗi IP) làm chạy cả bộ Playwright một lượt bị 401/429; chạy từng file, nghỉ ~1 phút giữa các file.
- Cần người dùng xác nhận: (1) mục "Hồ sơ" của học viên (giấy tờ) cũng bị khóa; (2) chuyển khoản lưu chung kênh `CASH`, nếu muốn kênh riêng cần thêm giá trị enum (đổi schema, phải duyệt); (3) học viên có nhiều hồ sơ: kích hoạt khi một hồ sơ đủ Đợt 1.

## Không dùng Neon nữa (16/12/2026)

Người dùng quyết: database là PostgreSQL cục bộ. Đã sửa CLAUDE.md, README, DATABASE.md (đầu trang), HANDOFF_GEMINI.md, `.env.example`, `BAO_CAO_DO_AN_2.md`, `SLIDE_BAO_VE_DO_AN_2.md` (thêm BR27, BR28; xuất lại `BAO_CAO_DO_AN_2.docx`). Giữ nguyên là lịch sử: KE-HOACH, các đoạn cũ trong PROGRESS, tài liệu deploy (cách deploy mới cần người dùng quyết).

## Dọn tồn đọng (16/12/2026)

- Nhánh `feat/don-dep-va-sua-loi-ton-dong` đã là tổ tiên của `main` (không còn gì để merge).
- `chup-anh-bao-cao-con-lai.spec.ts` (chưa commit, của người dùng) đã thêm bước chọn radio "Quản trị"; chạy riêng trên DB local 2/2 đạt. Ảnh `docs/screenshots/` do lần chạy sinh lại đã hoàn tác, không đưa vào Git. Việc "cần Antigravity sửa" ở mục trên đã xong (`test-hoc-vien-giao-vien.spec.ts` sửa từ trước).
- Báo cáo Đồ án 2: còn `[ĐIỀN TÊN GVHD]` chờ người dùng điền.

## Mốc B (nhánh feat/supabase-core-all): tuyển sinh, học tập/thi thử, thanh toán PayOS

Đã làm (16/12/2026), kiểm trên Supabase cục bộ:
- Công khai (anon): `cong_khai_*` (site-info, khóa học, khai giảng, bài viết có tìm không dấu, FAQ), tra cứu hồ sơ bằng mã + SĐT. Edge Function `public-admissions` (Turnstile, consent, CCCD AES-256-GCM + hash HMAC, chốt `feeSchedule`); `xem-cccd` (ADMIN thấy đủ + ghi `audit_logs`; tư vấn thấy `079200******`).
- Hồ sơ: RPC `ho_so_*` (ma trận 8 trạng thái DATABASE.md 11.2, `registration_logs`, xếp lớp tạo `enrollments` cùng giao dịch, giấy tờ, nguồn khách).
- Học tập/thi: RPC `thi_*`, `bat_dau_thi_thu`, `nop_thi_thu` (token ký HMAC, khách không lưu), `bat_dau_thi`, `nop_bai` (chấm ở server, không trả `isCorrect`/`explanation`/`isCritical` trước khi nộp, quá hạn +2 phút bỏ đáp án), ôn tập, `hv_*` (tổng quan, lý thuyết, bài học, BR14). Chưa đủ Đợt 1: 403 `ACCOUNT_PENDING_ACTIVATION` (BR27, không cache).
- PayOS: `ghi_nhan_da_tra` (một hàm, idempotent, từ chối thiếu tiền, link CANCELLED/EXPIRED trả muộn -> lưu dữ liệu + báo kế toán, KHÔNG tự cộng), Edge Function `payos-create-link`, `payos-webhook` (`verify_jwt=false`), `payos-sync`. Thu quầy lẻ `thu_quay` (khóa dòng hồ sơ, không vượt công nợ), `huy_phieu_thu`, `sua_hoc_phi`. Realtime bật cho `payments`.
- Web: `lib/data/routes.ts` nối mọi route công khai, tuyển sinh, thi thử/ôn tập, học viên, thanh toán; `lib/api.ts` đọc công khai qua bảng ánh xạ.

Kiểm chứng thật: `npm:@payos/node@2` chạy được trong Deno của Edge Runtime 1.81; `scripts/kiem-chung-payos.mjs` (khóa thử, không gọi PayOS thật) đạt toàn bộ; RPC ôn tập trả đủ 600 câu mỗi hạng (jsonb một giá trị nên PostgREST `max_rows` không cắt).

Chưa nối (còn ở Mốc C hoặc việc sau): `admissions/registrations/:id/account|email`, `admissions/classes|intakes|consultations` (CRUD quản trị), `admin/cms/*`, `admin/questions|modules|exam-*`, `admin/extra-bookings|fees`, thực hành/giáo viên/DAT/báo cáo/thông báo. Email xác nhận đăng ký (`emailQueued` luôn false) chờ `send-email-resend`.

## Mốc C (nhánh feat/supabase-core-all, 16/12/2026, chờ duyệt): vận hành, email, pg_cron, nối route

**Đã làm**
- 5 migration `20261219*`: xe, ghi danh, phân công (BR02, BR11), lịch thực hành (BR16), lịch lý thuyết, DAT + `dat_adjustment_logs`, thông báo + Realtime, kỳ thi (BR17, BR22), tập thêm, phí phát sinh, lớp/đợt/tư vấn, CMS, báo cáo, nhật ký, nhắc nhở (BR18), quản trị câu hỏi/học liệu/đề.
- **Sửa lỗi bảo mật có từ Mốc A/B** (`20261219000000`): `auth_role()` trả NULL với tài khoản bị khóa, nên `IF auth_role() NOT IN (...)` không chặn; JWT còn hạn của tài khoản bị khóa gọi được RPC quản trị. Đã cho trả `''`, có kiểm trong `scripts/kiem-chung-auth.mjs`.
- Edge Function `send-email-resend` (chưa có `RESEND_API_KEY` + `EMAIL_FROM` thì chỉ ghi log, không gửi) và `reminders-cron`; pg_cron `reminders-cron` chạy mỗi giờ, tạo thông báo bằng SQL, chống trùng bằng `reminder_logs`.
- `apps/web/src/lib/data/routes.ts`: nối 188/191 endpoint NestJS cũ. Không nối qua web: `payments/payos/webhook` (Edge Function `payos-webhook` nhận trực tiếp). Hai endpoint nhập DAT rewrite sang `/api/dat/import` (handler ở nhánh `feat/supabase-qa-handlers`).
- Bỏ `NEXT_PUBLIC_API_URL`/cổng 3001 khỏi `src/lib`; `lib/api.ts` không còn kéo `next/headers` vào client (trước đó `npm run build` lỗi).

**Kết quả kiểm (máy cục bộ)**
- `supabase db reset`: sạch. `node scripts/kiem-chung-auth.mjs`: tất cả đạt.
- Chạy thử qua web (Next dev + Supabase cục bộ), 152 phép kiểm, 4 vai trò nhân viên/giáo viên + học viên: 152 đạt, 0 lỗi (gồm trùng lịch 409, giáo viên hết phân công 403, nhắc nhở chạy lần hai gửi 0).
- `npm run build`: đạt. `npm run lint`: đạt.

**Cần làm khi triển khai**
- Merge `feat/supabase-qa-handlers` để có `/api/dat/import` và `/api/reports/export`; chưa merge thì nhập file DAT trả 501.
- Secrets Edge Function: `RESEND_API_KEY`, `EMAIL_FROM`, `WEB_URL`, `CRON_SECRET`. Vault: `reminders_cron_url`, `cron_secret` (chưa có thì cron vẫn tạo thông báo trong web, không gọi gửi email).
- Chạy cục bộ cần `export SUPABASE_AUTH_CAPTCHA_SECRET=1x0000000000000000000000000000000AA` (khóa thử công khai của Cloudflare) trước `supabase start`/`db reset`.

**Chưa làm / chưa kiểm**
- Form đăng nhập chưa có ô Turnstile: bản production chưa đăng nhập được cho tới khi thêm (đụng giao diện).
- Chưa gửi email thật qua Resend, chưa gọi PayOS thật, chưa thử cron gọi Edge Function qua pg_net, chưa thử Realtime trên trình duyệt.
- Chưa chạy Playwright. RPC không ghi IP vào `audit_logs`; chưa ghi LOGIN/LOGOUT vào nhật ký.

## Gộp `feat/supabase-qa-handlers` vào `feat/supabase-core-all` (16/12/2026)

- Gộp không xung đột (`0f3d70f`), chưa push, chưa merge `main`.
- Sửa: hai route nhập DAT chuyển tiếp trong `app/api/[...path]/route.ts` thay cho rewrite. Với rewrite, `?step=preview` không tới handler nên "Xem trước" nhập thật vào database.
- Chạy thử trên bản build (đã bỏ 2 dòng ở mục 1 dưới) với Supabase cục bộ: 30/30 phép kiểm đạt (xem trước, nhập CSV và XLSX, nhập lại không trùng, sai vai trò 403, xuất theo từng vai trò, che CCCD, nhật ký).
- pgTAP: 243/245 đạt. Hai test trượt trong `01_schema_and_rls_enabled.sql` vì viết cho 53 bảng, chưa tính `he_thong_khoa` (Mốc B; bật RLS, cố ý không có policy).

**Đã sửa 4 lỗi trong file của Antigravity (bạn cho phép 16/12/2026)**
1. Bỏ `export const runtime = "nodejs"` ở hai route (không dùng được với `cacheComponents`); `npm run build` đạt.
2. Xuất báo cáo đọc theo trang thay vì dừng ở 1000 dòng (`max_rows` của PostgREST). Thử: 1201 hồ sơ và 1200 giao dịch ra đủ, công nợ đúng.
3. CSV thêm `'` trước ô chữ bắt đầu bằng `= + - @` để Excel không chạy như công thức.
4. `01_schema_and_rls_enabled.sql` tính bảng thứ 54 `he_thong_khoa`. pgTAP 246/246 đạt.

Chạy lại trên nhánh này: build, lint đạt; nhập/xuất qua web 35/35 đạt (nhập file 1500 dòng cũng đủ). Chưa bấm trên giao diện, chưa chạy Playwright.

## Lệnh 4B (16/12/2026, nhánh `feat/supabase-core-all`, chờ duyệt): Turnstile đăng nhập, Playwright trên Supabase cục bộ

**Đã làm**
- `/login` hiện Turnstile khi có `NEXT_PUBLIC_TURNSTILE_SITE_KEY` và gửi `captchaToken` qua adapter. Không có site key: chạy cục bộ dùng token thử.
- Sửa adapter: `GET /api/users` trả 403 cho vai trò khác ADMIN (trước trả 200 với dòng RLS cho phép; Playwright bắt được).
- `rang_buoc.sql`: 54 bảng, xuất TAP (trước đó `supabase test db` FAIL ở file này).
- Playwright chạy bằng `scripts/chay-e2e.sh` (bản build, dữ liệu `[TEST]` từ `scripts/chuan-bi-e2e.mjs`). Sửa hạ tầng test: config bỏ NestJS, 2 spec đổi URL API sang cổng 3000; không sửa assert nào.

**Kết quả (cục bộ):** `supabase test db` 247/247; build, lint đạt; Playwright 38/38 (37 ở lượt chính, `lo-trinh-bo-de` chạy lượt riêng vì cần `test_hocvien` đã kích hoạt). Để chạy e2e phải nâng tạm `auth.rate_limit.sign_in_sign_ups` (mặc định 10 lần/5 phút) trong `config.jsonc`.

**Endpoint NestJS cũ không nằm trong bảng `routes.ts`:** `GET /api` (hello của khung NestJS, bỏ), `POST /api/payments/payos/webhook` (Edge Function `payos-webhook`), `POST /api/admin/dat/imports/preview|commit` (Route Handler `/api/dat/import`).

**Lỗi còn lại, cần xử lý trước hoặc trong deploy**
- Đổi mật khẩu (`auth/change-password`) kiểm mật khẩu cũ bằng `signInWithPassword` nhưng form `/account/password` chưa có Turnstile: production bật captcha thì đổi mật khẩu sẽ lỗi.
- Bản build ghi lỗi `Date.now() while prerendering` (từ supabase-js, `cacheComponents`) vào log server ở nhiều trang cần đăng nhập; test vẫn đạt, chưa sửa.
- Playwright hiện có chưa bấm nhập file DAT hay xuất báo cáo trên giao diện.
- `e2e/test-hoc-vien-giao-vien.spec.ts` có họ tên 4 học viên và tên giáo viên là tên giả (người dùng xác nhận 16/12/2026), không chặn push.

## Lệnh 4C (16/12/2026, nhánh `feat/supabase-core-all`, chờ duyệt): đối chiếu 1-1 với bản demo NestJS

**Cách đối chiếu:** diff toàn bộ `apps/web/src`, `apps/web/public`; chạy NestJS cũ (bản sao ngoài repo) trên bản chụp của chính database Supabase cục bộ rồi so JSON với bản mới: 135 lời gọi GET (khách + 5 vai trò) và 42 bước ghi.

| Nhóm | Kết quả |
| --- | --- |
| 85 trang, component, menu 5 vai trò, nhãn, `lib/demo.ts`, `NEXT_PUBLIC_DEMO` | Giống 100% (cùng từng byte), trừ `/login` có Turnstile |
| `public/` (ảnh, logo, 564 file) | Giống 100% |
| Trang chủ, khóa học, học phí, khai giảng, tin tức, hỏi đáp | Giống 100% (JSON) |
| Đăng ký, tra cứu hồ sơ, yêu cầu tư vấn | Giống 100% |
| Đăng nhập, `auth/me` 5 vai trò | Giống; phiên chuyển từ JWT `mh_token` sang cookie Supabase Auth (khác do kiến trúc) |
| Chờ kích hoạt BR27 (403 `ACCOUNT_PENDING_ACTIVATION`) | **Đã vá**: trước trả mã thô, nay trả `code` + câu tiếng Việt như cũ |
| Thi thử B 30 câu / C1 35 câu, học viên thi và nộp, kết quả | Giống 100% |
| Câu hay sai, tìm theo câu sai nhiều | Giống số lần sai; thứ tự giữa các câu bằng điểm không cố định ở cả hai bản |
| Thu quầy lẻ, hủy phiếu BR28, khóa lại, mở lại | Giống 100% |
| PayOS: học viên demo Đợt 1 = 2.000đ | **Đã vá** script demo. Tạo link và đối soát thật chưa gọi (phần ghi nhận đã có pgTAP) |
| Lịch thực hành, lịch lý thuyết, lịch rảnh giáo viên, kỳ thi, phí, thông báo | Giống 100% |
| Tập thêm, yêu cầu của giáo viên | Giống, bản mới trả thừa vài trường giao diện không dùng |
| Nhập DAT CSV: xem trước, ghi | **Đã vá**: thiếu `SUPABASE_SERVICE_ROLE_KEY` trong `.env.example` và script chạy nên trả 500; `createdAt/updatedAt/finishedAt` thiếu `Z` |
| Tiến độ DAT | **Đã vá**: bỏ trường `class` thừa |
| Danh sách tài khoản | **Đã vá**: `createdAt` thiếu `Z` (trình duyệt hiện lệch 7 giờ) |
| Nhật ký hệ thống | **Đã vá**: thao tác CMS ghi lại nội dung `after` (migration `20261220000000`). Cột IP trống với thao tác qua RPC (khác do kiến trúc) |
| Dashboard, báo cáo quản trị | Giống số liệu; thứ tự nhóm không cố định ở cả hai bản |
| Câu báo lỗi 403 và lỗi kiểm dữ liệu | Cùng mã HTTP, khác câu chữ (bản mới: `Không có quyền`...) |
| Xem CCCD | Không so được: hai bản dùng khóa mã hóa khác nhau |
| 3 endpoint không qua `routes.ts` | Webhook ở Edge Function, 2 endpoint nhập DAT ở Route Handler (đã so ở trên). Không thiếu cho demo |

**Script demo:** `SEED_TEST_PASSWORD='...' node scripts/tao-hoc-vien-demo-payos.mjs` tạo 5 tài khoản `[TEST]` theo vai trò và `demo_payos@gmail.com` (Đợt 1 = 2.000đ) trên Supabase cục bộ; chạy lại được. Các script Prisma cũ khác trong `scripts/` chưa chuyển (không cần cho demo).

**Hạ tầng test:** Playwright nhận `E2E_PORT` (khi cổng 3000 bận); sửa `trap` trong `chay-e2e.sh`.

**Kết quả (cục bộ):** `supabase test db` 249/249; build, lint đạt; Playwright 38/38.

**Lỗi còn lại, cần xác nhận**
- Đã sửa (16/12/2026, người dùng duyệt sau báo cáo): bộ lọc "Chỉ khách cần gọi hôm nay" ở `/admin/registrations` trước không lọc (trang gửi `denHanGoiLai`, API đọc `callbackDue`; lỗi có từ bản cũ). Thêm 1 test Playwright, tổng 39/39.
- Các mục còn lại của Lệnh 4B (Turnstile ở `/account/password`, log `Date.now()`) giữ nguyên.

## Chốt lỗi QA trước Lệnh 5 (16/12/2026, nhánh `feat/supabase-core-all`, chờ duyệt)

**Đã làm**
- Gộp `feat/supabase-qa-handlers` `6ab2477` (`bdfb99b`); 3 file xung đột giữ bản của nhánh này (đã có `E2E_PORT`).
- Phân quyền GET: `/api/users` đã vá từ 4B; rà tiếp thấy `admin/practice/schedules` và `admin/theory-schedules` trả 200 cho TEACHER, STUDENT (RPC dùng chung), nay 403. Test mới `e2e/phan-quyen-get.spec.ts` kiểm các GET quản trị theo ma trận `@VaiTro` của API cũ, 4 vai trò ngoài ADMIN.
- Lỗi prerender `Date.now()`: `await connection()` trong `supabaseServer()` và `api/dat/_auth.ts`; route xuất báo cáo `unstable_rethrow`. Log server của lượt e2e: từ 473 dòng xuống 0.
- Đăng xuất: route luôn xóa cookie `sb-*-auth-token` kể cả khi GoTrue lỗi, nút luôn chuyển về `/login`. Có test.
- `.env.example` và Turnstile `/login`: đã xong từ 4B.
- `scripts/chay-e2e.sh`: chạy cả `lo-trinh-bo-de` trong cùng một lượt (spec tự kích hoạt tài khoản trước khi chạy), tự nâng rate-limit đăng nhập rồi trả lại, khóa không cho hai lượt chồng nhau (mỗi lượt đặt lại mật khẩu tài khoản `[TEST]`, chồng nhau thì 401). Không sửa assert giao diện nào.

**Kết quả (cục bộ):** `supabase test db` 249/249; build, lint đạt; Playwright 44/44 trong một lượt, `--workers=1`, `E2E_LO_TRINH=1`.

**3/191 endpoint NestJS cũ không nối trong `routes.ts`**
1. `POST /api/payments/payos/webhook`: PayOS gọi thẳng Edge Function `payos-webhook`.
2. `POST /api/admin/dat/imports/preview`: multipart, `app/api/[...path]/route.ts` chuyển sang Route Handler `/api/dat/import?step=preview`.
3. `POST /api/admin/dat/imports/commit`: như trên, `?step=commit`.

(`GET /api` là "hello" mặc định của khung NestJS, không tính.)

**Còn lại trước deploy:** `/account/password` chưa có Turnstile (đã xử lý ở Lệnh 4D bên dưới).

## Lệnh 4D (16/12/2026, nhánh `feat/supabase-core-all`, chờ duyệt): Turnstile đổi mật khẩu, bộ lọc đến hạn gọi lại

- `/account/password` dùng cùng component Turnstile với `/login`, gửi `captchaToken` cho bước kiểm mật khẩu cũ. Không có site key thì không hiện, không chặn. Captcha trượt báo "Xác minh không thành công" thay vì "Mật khẩu hiện tại không đúng".
- `GET /api/admissions/registrations` nhận cả `denHanGoiLai` và `callbackDue`; test lọc trong `admissions.spec.ts` kiểm cả hai.
- Kết quả (cục bộ): `supabase test db` 249/249; lint, build đạt; `E2E_PORT=3100 ./scripts/chay-e2e.sh` 44/44. Thử thêm trên bản build với site key thử của Cloudflare: chưa có token thì bị chặn, sai mật khẩu báo đúng, đổi thành công hai lần liên tiếp.
- Chưa thử với khóa và tên miền thật (làm khi deploy).
- Lệnh 4E trùng nội dung 4D, không sửa code. Chạy lại trên `05c9c8b`: pgTAP 249/249, lint, build, Playwright 44/44 đạt. Thử thêm trên bản build không có site key: không hiện widget, đổi mật khẩu thành công.

## Sửa nghiệp vụ DAT: Giáo viên nhập DAT lưu thẳng `VERIFIED` (18/12/2026, nhánh `feat/teacher-nhap-dat`, chờ duyệt)

**Đã làm**
- Migration mới `supabase/migrations/20261223000000_teacher_nhap_dat.sql` (không sửa migration cũ):
  - Thêm RPC `public.teacher_nhap_dat(p jsonb)` (`SECURITY DEFINER`, `SET search_path = ''`, lấy `me`/`tid` từ `auth_user_id()`/`auth_teacher_id()`, bỏ qua `teacherId`/`userId` từ client). Kiểm `TEACHER`, phân công đang hiệu lực (`endedAt IS NULL`), đã kích hoạt Đợt 1 (BR27), đầu vào qua `dat_kiem_gia_tri`, xe đang hoạt động (nếu chọn). Ghi trong 1 transaction: `dat_import_jobs` (`MANUAL`, `COMPLETED`), `dat_raw_records` (chống bấm đúp `23505`), `dat_sessions` (`source = 'MANUAL'`, `verification = 'VERIFIED'`, `teacherId = tid`, `verifiedById = me`, `verifiedAt = now()`; `EXCLUDE` chặn trùng giờ `23P01`), `audit_logs` (`TEACHER_CREATE_DAT_MANUAL`). `REVOKE` từ `PUBLIC, anon`, `GRANT` cho `authenticated`.
  - Cập nhật `public.dat_tien_do_cua` cộng mọi phiên `VERIFIED` (`syncedVerified` + `manualVerified`) vào `counted` (km, giờ, ban đêm, `done`). `dieu_kien_du_thi` (BR17) gọi trực tiếp hàm này nên tự động cộng theo.
  - Cập nhật `public.dat_tien_do` trả thêm `teacherId` trong `datSessions` để UI phân biệt `"Giáo viên nhập tay"` và `"Nhập tay"`.
  - RLS giữ nguyên: `TEACHER` không có quyền `UPDATE`/`DELETE` trên `dat_raw_records`, `dat_sessions`, `dat_adjustment_logs`; chỉ `SELECT` `dat_sessions` của học viên đang phụ trách đã kích hoạt.
- Sinh lại `apps/web/src/types/database.ts` từ Supabase cục bộ.
- Adapter `apps/web/src/lib/data/routes.ts`: thêm `POST teacher/dat/sessions` -> `teacher_nhap_dat` (`loiTuDb` ánh xạ `23P01`/`23505` -> 409, `42501` -> 403, `P0002` -> 404).
- Giao diện:
  - Tạo `apps/web/src/app/teacher/dat/form-nhap-dat.tsx` và cập nhật `apps/web/src/app/teacher/dat/page.tsx`: nút/form "Nhập phiên DAT" màu `#0279b8`, cỡ lớn thân thiện điện thoại; dropdown chỉ học viên đang phụ trách đã kích hoạt và xe đang hoạt động; lưu xong gọi `router.refresh()` cập nhật bảng tiến độ, thanh tiến độ và danh sách phiên từng học viên; không có nút sửa/xóa, có link gửi `/teacher/requests` cho Admin xử lý nếu nhập nhầm.
  - Cập nhật `apps/web/src/lib/dat.ts`, `apps/web/src/components/portal/dat.tsx`, `apps/web/src/app/student/dat/page.tsx`, `apps/web/src/app/admin/dat/reports/page.tsx`, `apps/web/src/app/admin/dat/dat-forms.tsx` để hiển thị nhãn `"Giáo viên nhập tay"` và phản ánh đúng quy tắc cộng `manualVerified`.
- Đồng bộ tài liệu: `docs/BUSINESS_RULES.md`, `docs/BANG_CHOT_NGHIEP_VU.md`, `docs/DATABASE.md`, `docs/Minh_Huy_File_Chot_Trien_Khai_v2.md`.
- Kiểm thử: thêm `supabase/tests/05_teacher_nhap_dat.sql` (đủ 7 kịch bản a–g + kiểm đầu vào) và `apps/web/e2e/teacher-nhap-dat.spec.ts`.

**Kết quả (cục bộ):** `supabase migration up --local` sạch; `supabase test db` **280/280 PASS** (6 file); `npm run lint -w web` sạch; `npm run build -w web` đạt (91/91 trang); Playwright **45/45 PASS** (44 test cũ + 1 test mới `teacher-nhap-dat.spec.ts`). Chưa đẩy lên Cloud, chưa commit/push/merge `main`.

## Kiểm tay vai trò học viên (18/12/2026)

Thêm `scripts/tao-10-hoc-vien-kiem-tay.mjs` (10 tài khoản `[TEST]`) và `docs/KIEM_TAY_HOC_VIEN.md`. Mới kiểm cú pháp; chưa chạy trên Cloud (người dùng tự chạy, tự đặt mật khẩu).

Thêm `scripts/tao-30-nhan-su-kiem-tay.mjs` (10 giáo viên, 10 tư vấn viên, 10 kế toán, 10 hồ sơ NEW `[TEST]`); danh sách 40 tài khoản ở `docs/TAI_KHOAN_KIEM_THU.md` (không vào Git). 10 học viên đã tạo trên Cloud; 30 nhân sự đã tạo trên Cloud, đã đối chiếu (18/12/2026).
