# Bàn giao cho Gemini

Cập nhật 16/12/2026. Website và hệ thống quản lý đào tạo lái xe ô tô Minh Huy (chỉ hạng B và C1).

**Việc của Gemini:** đọc, lập kế hoạch cho từng chặng, người dùng duyệt rồi mới làm. Làm một chặng, dừng, báo cáo.

## 1. Đọc theo thứ tự (không quét cả repo, không mở `.env`)

1. [CLAUDE.md](../CLAUDE.md): quy chuẩn bắt buộc, áp dụng cho mọi công cụ.
2. [BUSINESS_RULES.md](BUSINESS_RULES.md): quyết định mới nhất (BR01 đến BR28), thắng V2 nếu khác nhau.
3. [PROGRESS.md](PROGRESS.md): hiện trạng chi tiết; mục cuối là mới nhất.
4. [V2](Minh_Huy_File_Chot_Trien_Khai_v2.md): chỉ đọc mục liên quan. [DATABASE.md](DATABASE.md), [schema.prisma](../apps/api/prisma/schema.prisma).
5. [DEPLOY_CHECKLIST.md](DEPLOY_CHECKLIST.md) khi tới bước triển khai.

Không dùng `MINH_HUY_SCOPE.md` (bản cũ).

## 2. Công nghệ

Monorepo npm: `apps/web` (Next.js, Tailwind, cổng 3000), `apps/api` (NestJS, Prisma 6, PostgreSQL cục bộ, cổng 3001), `packages/shared`. JWT trong cookie, PayOS, Jest, Supertest, Playwright. Tên mã nguồn API phần lớn là tiếng Việt không dấu (`tuyen-sinh`, `de-thi`, `hoc-vien`...).

## 3. Đang ở đâu

Chặng 1 đến 4 và nhánh `feat/giao-dien-moi` (người dùng duyệt, merge ngày 13/12/2026) đã vào `main` (đã push, `main` khớp `origin/main` ngày 15/12/2026; chưa chạy lại build và test từ 13/12). Trước khi merge: build đạt, lint không lỗi (18 cảnh báo ở API), 28/28 test đạt, e2e đạt (API 347/347, Playwright 26/26).

Nhánh đó gồm (chi tiết: các mục ngày 13/12/2026 trong PROGRESS):

- Giao diện công khai mới, màu chính `#0279b8` (áp cả các cổng), ảnh Pexels, hiệu ứng bằng CSS.
- Khách thi thử ở `/thi-thu/lam-bai`, không lưu lịch sử; học viên có lộ trình bộ đề (chưa kiểm tra trên trình duyệt).
- Trang khóa học `/khoa-hoc/hang-b`, `/hang-c1`; logo vẽ tạm; nút Zalo.
- Nhớ dữ liệu công khai 60 giây, ảnh AVIF/WebP.
- **Dữ liệu mẫu không có thật** (giáo viên, đánh giá, "98%"...) ở `apps/web/src/lib/demo.ts`, không gắn nhãn; bản production tự ẩn trừ khi đặt `NEXT_PUBLIC_DEMO=1`.

Đã có: website công khai, đăng ký và tra cứu hồ sơ, đăng nhập 5 vai trò, cổng Admin, giáo viên, học viên, thi thử, thực hành, DAT (import file, nhập tay), học phí và PayOS, thông báo, nhắc nợ, kỳ thi, báo cáo.

Chặng 1 (hoàn thành 10/12/2026):

- Admin quản lý chương, bài học, tài liệu (`/admin/learning-content/[id]`). Tài liệu chỉ xóa được, không bật/tắt (không có cột).
- Sửa lỗi BR17: bài đã tắt không còn tính là đã học.
- Sửa, xóa lớp; tạo, sửa đợt khai giảng (`/admin/classes`).
- Tìm tin tức (`/tin-tuc?q=`), trang `/huong-dan-ho-so`.

Kiểm tra Chặng 1: người dùng xác nhận build, lint, test và giao diện đã ổn.

Chặng 2: Neon đủ 600 câu, 20 đề B, 18 đề C1; ảnh câu hỏi và `scripts/` đã vào Git.

Chặng 3 (hoàn thành 10/12/2026, đã merge vào `main`): Admin sửa học phí, đợt đóng (BR26); chi tiết trong PROGRESS.

Chặng 4 (hoàn thành 11/12/2026, đã merge vào `main`): lịch học lý thuyết (ST09), migration `20261211000000_theory_schedules` đã áp lên Neon; người dùng xác nhận build, lint, test, giao diện ổn.

**Mới (15/12/2026):** đã nạp 49 học viên khóa 231, 232, 234 (tài khoản test, hồ sơ dùng ngày sinh/CCCD/địa chỉ tạm [TEST]). Script `scripts/import-hoc-vien-khoa-231-232-234.mjs`, danh sách: [DANH_SACH_TAI_KHOAN_HOC_VIEN.md](DANH_SACH_TAI_KHOAN_HOC_VIEN.md), chi tiết cuối [PROGRESS.md](PROGRESS.md). Đã có GV Đỗ Tấn Huỳnh (`do_tan_huynh@minhhuy.test`) phụ trách 4 học viên, kèm 4 lịch mẫu (`scripts/import-giao-vien-va-gan-hoc-vien.mjs`). Còn thiếu: khóa CCCD trong `.env`, học phí/thanh toán, dữ liệu thật của học viên.

**Mới (16/12/2026), nhánh `feat/kich-hoat-hoc-vien-theo-hoc-phi` (người dùng đã duyệt, đã merge vào `main`, commit merge `7fa42ea`, đã push):** học viên chỉ học được sau khi đóng đủ Đợt 1 (PayOS hoặc Kế toán ghi nhận thu quầy, có thể đóng lẻ); trước đó chỉ xem/đóng học phí. Trạng thái tính từ giao dịch, `schema.prisma` không đổi; có migration `20261216090000_cho_thu_le_nhieu_lan` bỏ chỉ mục `payments_one_paid_cash` để thu lẻ nhiều lần (đã chạy DB local). Chi tiết: BR27, BR28 trong [BUSINESS_RULES.md](BUSINESS_RULES.md) và mục cuối [PROGRESS.md](PROGRESS.md). Học viên TEST cần chạy `scripts/kich-hoat-hoc-vien-test.mjs` thì Playwright HV-1..3, GV-1..2 mới chạy được (đã chạy DB local). Playwright luồng mới: `apps/web/e2e/kich-hoat-hoc-vien.spec.ts`. Kết quả trước khi merge: build, lint sạch; unit 34/34; API e2e 359/359; Playwright smoke 17, admissions 3, auth 7, kích hoạt 3, học viên/giáo viên 5 đều đạt. Chạy từng file, nghỉ ~1 phút (giới hạn đăng nhập 5 lần/phút/tài khoản). Neon không dùng nữa nên không còn việc nào trên Neon; migration `20261216090000_cho_thu_le_nhieu_lan` và script `scripts/kich-hoat-hoc-vien-test.mjs` đã chạy trên DB local. Spec chụp ảnh `chup-anh-bao-cao-con-lai.spec.ts` (chưa commit, của người dùng) đã sửa chọn radio "Quản trị", chạy 2/2 đạt trên DB local.

## 4. Việc còn lại, theo thứ tự đề xuất

1. **Sửa học phí, đợt đóng** (BR26): xong, đã merge vào `main`; người dùng xác nhận build, lint, test, giao diện ổn.
2. **Lịch học lý thuyết** (V2 ST09): xong, đã merge vào `main` (xem PROGRESS, Chặng 4).
3. **Giao diện mới** (`feat/giao-dien-moi`): xong, đã merge vào `main`.
4. **Deploy**, rồi thử thật PayOS (đăng ký webhook), Turnstile, SMTP.

Hồ sơ đồ án: đã có `docs/SRS.md`, `docs/BAO_CAO_DO_AN_2.md` (nháp; đã có tên sinh viên và MSSV, còn `[ĐIỀN TÊN GVHD]` và các chỗ `[CHÈN HÌNH: ...]` sơ đồ) và `docs/SLIDE_BAO_VE_DO_AN_2.md` (17 slide).

Nhánh `feat/don-dep-va-sua-loi-ton-dong` (15/12/2026, đã merge vào `main`) đã làm: tìm tin không dấu, lint API 0 cảnh báo, `docs/DANH_SACH_CHO_XAC_MINH.md`, `docs/SRS.md`, rà script deploy (chưa chạy thật). Kiểm tra: build, lint, 31 unit, e2e API 349/349, Playwright 26/26 đều đạt. Chi tiết: mục cuối PROGRESS.

Lượt 15/12/2026 (cùng nhánh): thêm `docs/BANG_CHOT_NGHIEP_VU.md` (phần A: 6 mục cần chốt kèm phương án, chưa sửa schema; phần B: tài nguyên thật cần thay), `docs/HUONG_DAN_DEPLOY_THUC_TE.md` (kiểm toán và bước tay), `scripts/khoa-tai-khoan-test.mjs` (mặc định chỉ xem trước, `--apply` mới khóa, chưa chạy lên Neon), `apps/web/e2e/lo-trinh-bo-de.spec.ts` (bỏ qua trừ khi `E2E_LO_TRINH=1`, vì ghi dữ liệu lên database). Việc kế: chờ người dùng duyệt merge, duyệt chạy test lộ trình bộ đề trên Neon, và chọn các mục trong BANG_CHOT_NGHIEP_VU trước khi đổi schema.

Còn lại:

- Không có luồng chuyển học viên sang lớp khác (đã kiểm tra mã): thêm thì cần người dùng chốt nghiệp vụ, rồi rà trùng giờ với lịch tập lái.
- Thử lộ trình bộ đề của học viên trên trình duyệt (cần xếp tài khoản học viên TEST vào lớp, ghi dữ liệu test lên DB local).
- Chạy thử script deploy trên database trống (PostgreSQL cục bộ đã có trên máy).

Cần duyệt vì đụng schema hoặc nghiệp vụ: điểm danh lý thuyết (yêu cầu dự 70% còn CHỜ XÁC MINH), bảng `payment_receipts`, quyền xem học phí của CONSULTANT, nhà cung cấp DAT, tìm tin bằng `unaccent` khi có nhiều bài.

Việc nhỏ còn thiếu: chọn hạng cho chương (hiện dùng chung B và C1); chặn đăng ký khi đợt đủ sĩ số (hỏi người dùng trước).

## 5. Cần người dùng quyết hoặc cung cấp

- Các mục "Chưa chốt" trong BUSINESS_RULES, nhà cung cấp DAT, và mục "Cần bạn xác nhận" trong PROGRESS.
- Logo, ảnh thật, email, Facebook của trung tâm; xác nhận hotline có Zalo, logo tạm dùng được không, các câu CHỜ XÁC MINH trên trang khóa học.
- Trước khi chạy thật: người dùng tự điền khóa vào `.env`, bỏ `SEED_TEST_PASSWORD`, khóa 5 tài khoản TEST.

Đã chốt **không làm**: quên mật khẩu (BR25, Admin đặt lại), hạng A1 và A.

## 6. Quy tắc hay bị sai

- Đổi `schema.prisma`, vai trò, nghiệp vụ, thêm thư viện lớn: hỏi trước. Đổi schema kèm migration mới; không `db push`, không `migrate reset`, không sửa migration đã commit.
- **Từ 16/12/2026 không dùng Neon nữa (người dùng quyết).** Database là PostgreSQL cục bộ (`localhost:5432/minh_huy`); migration và seed áp thẳng lên đó bằng `prisma migrate deploy` / `migrate dev`. Mọi ghi chú "Neon" còn lại trong tài liệu là lịch sử. Không đụng vào Neon.
- Prisma 6, không nâng phiên bản major. `apps/api` là ESM: import tương đối có đuôi `.js`.
- Next.js bản này khác tài liệu cũ: đọc `node_modules/next/dist/docs/` trước khi viết.
- Phân quyền kiểm tra ở backend theo từng bản ghi, có test truy cập chéo ID.
- Không bịa số liệu, ảnh, đánh giá, giấy phép; thiếu thì ẩn (ngoại lệ đã được người dùng chốt: dữ liệu mẫu ở bản demo, mục 3). Nội dung pháp luật chưa đối chiếu ghi **CHỜ XÁC MINH**.
- Không ghi khóa, mật khẩu, CCCD thật vào code, Git hay khung chat.
- Không merge vào `main` khi chưa được duyệt.
- Trả lời người dùng bằng tiếng Việt. Xong mỗi chặng thì cập nhật PROGRESS.md và file này.

## Cập nhật 15/12/2026: sửa 2 lỗi Playwright

- Nộp bài thi (500) đã sửa bằng một lệnh SQL thay cho nhiều `update`; `/teacher/students` đã sửa (API trả `theory`). Chi tiết trong `docs/PROGRESS.md`.
- Antigravity cần chạy lại 2 test case `HV-2` (nộp bài, kết quả thi thử) và `GV-1` (danh sách học viên giáo viên), chụp `hv-04-ket-qua-thi-thu.png` và `gv-02-danh-sach-hoc-vien.png` vào `docs/screenshots/`, rồi chạy `python3 scripts/xuat-bao-cao-word.py` để có đủ 16 ảnh.

## Cập nhật 15/12/2026 (đêm): báo cáo Word đủ 17 ảnh

- `docs/BAO_CAO_DO_AN_2.docx` đã xuất đủ ảnh; muốn xuất lại: `python3 scripts/xuat-bao-cao-word.py`. HV-2 và GV-1 đã có ảnh. Còn cần tên Giảng viên hướng dẫn cho bìa.

## Cập nhật 15/12/2026: đăng nhập chọn vai trò

- Form đăng nhập bắt buộc chọn Học viên / Giáo viên / Quản trị (`getByLabel('Học viên' | 'Giáo viên' | 'Quản trị').check()`). Mọi spec Playwright tự đăng nhập phải thêm bước này; sai vai trò hiện lỗi "không thuộc vai trò đã chọn".

## Cập nhật 15/12/2026: tối ưu tốc độ

- `schema.prisma` có `previewFeatures = ["relationJoins"]` (sau khi pull phải chạy `npx prisma generate`). Truy vấn nặng dùng `relationLoadStrategy: 'join'`.
- `JwtStrategy` nhớ tài khoản 15 giây (`xoaNhoNguoiDung(id)` khi đổi/đặt lại mật khẩu, khóa tài khoản); danh mục bài lý thuyết nhớ 45 giây (`xoaNhoDanhMucBaiHoc()` khi Admin sửa chương/bài/nhập CSV). Cả hai tắt khi `NODE_ENV=test`. Nếu thêm chỗ sửa chương/bài học mới thì phải gọi hàm xóa cache.
- Menu trái là `components/portal/menu-chuc-nang.tsx`. DB Neon ở Ohio nên mỗi truy vấn còn ~0,3 giây; dời sang Singapore là việc chờ chủ dự án quyết.

## Tối ưu tốc độ dev (15/12/2026)
- `next.config.ts`: `onDemandEntries` giữ trang đã biên dịch 15 phút (tối đa 10 trang), `experimental.staleTimes` dynamic 30s / static 180s, `optimizePackageImports: ["recharts"]` (web không dùng thư viện icon/date). `next dev` của Next 16 đã mặc định Turbopack nên giữ nguyên lệnh.
- `menu-chuc-nang.tsx`: `router.prefetch` khi rê chuột hoặc focus vào mục menu.
- `loading.tsx` đã có sẵn ở student/teacher/admin; mọi chỗ ghi dữ liệu phía client đã gọi `router.refresh()` (rà lại, không thiếu).
- Rà waterfall: các trang web và controller API đã dùng `Promise.all` từ đợt trước; chỗ còn tuần tự (audit-logs, tab payments) là phụ thuộc dữ liệu hoặc mỗi tab một truy vấn nên giữ.
- Chưa đo thời gian dev thực tế; cần người dùng chạy `npm run dev` kiểm tra cảm nhận.
