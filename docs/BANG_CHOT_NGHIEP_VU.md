# Bảng chốt nghiệp vụ và tài nguyên thật

Lập ngày 15/12/2026 từ [BUSINESS_RULES.md](BUSINESS_RULES.md) (mục "Chưa chốt"), [PROGRESS.md](PROGRESS.md) (mục "Cần bạn xác nhận"), [DANH_SACH_CHO_XAC_MINH.md](DANH_SACH_CHO_XAC_MINH.md), và tra cứu đồ thị mã nguồn (Graphify). **Chưa sửa `schema.prisma`, chưa thêm migration.** Mỗi mục có ô **Chọn** để bạn điền; chọn xong, gửi lại bảng này để làm tiếp.

## Phần A. Quyết định nghiệp vụ và schema

### A1. Điểm danh lý thuyết và yêu cầu dự 70%

- **Hiện trạng:** "Lý thuyết đạt" (BR17) = hoàn thành ≥ 70% bài học (BR04, học viên tự bấm "Đã học xong") **và** có ít nhất một bài thi thử đạt. Hằng số `LY_THUYET_TOI_THIEU_PHAN_TRAM = 70` ở [dieu-kien-du-thi.ts:6](../apps/api/src/ky-thi/dieu-kien-du-thi.ts). Lịch lý thuyết có bảng `theory_schedules` nhưng **không có** bảng điểm danh. Con số 70% ở nghĩa "dự ≥ 70% số buổi" còn **CHỜ XÁC MINH** (cần văn bản gốc).
- **Ảnh hưởng (theo đồ thị):** `kiemTraDieuKien` / `taiDieuKien` ([dieu-kien-du-thi.ts](../apps/api/src/ky-thi/dieu-kien-du-thi.ts), dùng trong `ky-thi.controller.ts` và cổng học viên), `lich-ly-thuyet.controller.ts`, `nhac-nho.service.ts`; bảng `theory_schedules` (quan hệ `classes`, `teacher_profiles`).
- **Phương án 1 (không đổi schema):** giữ nghĩa "70% bài học". Chỉ đổi nhãn trên web cho khỏi nhầm. Không có điểm danh.
- **Phương án 2 (đổi schema):** thêm bảng `theory_attendances(id, theoryScheduleId → theory_schedules, enrollmentId → enrollments, status PRESENT/ABSENT/EXCUSED, markedById → users, markedAt)`, unique `(theoryScheduleId, enrollmentId)`, index `(enrollmentId)`. Giáo viên điểm danh trên lịch của lớp mình (kiểm tra phân công ở backend). Điều kiện dự thi thêm vế: số buổi PRESENT / số buổi đã diễn ra ≥ ngưỡng (ngưỡng lưu ở `settings`, không viết cứng). Có test truy cập chéo ID.
- **Cần bạn chốt:** 70% là bài học, buổi học, hay cả hai? Có văn bản gốc nào không?
- **Chọn:** ☐ PA1  ☐ PA2  ☐ Khác: ______

### A2. Bảng `payment_receipts` (biên nhận lưu riêng)

- **Hiện trạng:** biên nhận được dựng từ giao dịch `payments` đã thanh toán (`status = PAID`); không có số biên nhận riêng, không hủy được biên nhận.
- **Ảnh hưởng:** `thanh-toan.service.ts`, `thanh-toan.controller.ts`, `quan-tri-thanh-toan.controller.ts`, `logic-thanh-toan.ts` ( `tomTat`, `lichDongPhi`), trang học phí của học viên và kế toán; bảng `payments`.
- **Phương án 1 (không đổi schema):** giữ cách dựng từ `payments`. Số biên nhận = `orderCode` (đã duy nhất, tự tăng). Đủ cho đồ án.
- **Phương án 2 (đổi schema):** thêm `payment_receipts(id, receiptNo unique, paymentId unique → payments, issuedAt, issuedById → users, voidedAt, voidReason)`. Phát hành khi `payments` chuyển PAID (trong cùng giao dịch cơ sở dữ liệu, để webhook PayOS gửi lại không phát hành hai lần); hủy chỉ ACCOUNTANT/ADMIN và ghi `audit_logs`. Cần backfill cho các giao dịch đã PAID.
- **Cần bạn chốt:** có yêu cầu pháp lý/kế toán về số biên nhận liên tục không? (Nếu có: PA2.)
- **Chọn:** ☐ PA1  ☐ PA2

### A3. Quyền xem học phí của `CONSULTANT`

- **Hiện trạng:** V2 ghi CONSULTANT "xem trạng thái cần tư vấn" của học phí; hiện **chặn hoàn toàn** (`VaiTro('ADMIN','ACCOUNTANT')` ở các route học phí). Báo cáo dashboard của CONSULTANT chỉ có tuyển sinh.
- **Ảnh hưởng:** `thanh-toan.controller.ts`, `bao-cao.controller.ts`, menu web của CONSULTANT, test IDOR ([idor.e2e-spec.ts](../apps/api/test/idor.e2e-spec.ts)). Không đổi schema.
- **Phương án:** thêm một route chỉ đọc, ví dụ `GET /api/payments/tu-van` (CONSULTANT, ADMIN), trả về **chỉ** cờ trạng thái theo hồ sơ (`CHUA_DONG` / `DANG_DONG` / `DA_DONG_DU` / `QUA_HAN`), **không** trả số tiền, mã giao dịch hay `webhookData`. Có test: CONSULTANT gọi các route học phí cũ vẫn 403.
- **Cần bạn chốt:** có mở không; nếu mở thì chỉ cờ trạng thái hay cả số tiền còn nợ?
- **Chọn:** ☐ Giữ chặn  ☐ Chỉ cờ trạng thái  ☐ Cả số tiền còn nợ

### A4. Nhà cung cấp DAT

- **Hiện trạng:** chưa có nhà cung cấp. Hệ thống không giả định API hay GPS: nhập tay có kiểm soát và import CSV/Excel; bảng `dat_providers`, `dat_devices`, `dat_import_jobs`, `dat_raw_records`, `dat_sessions`, `dat_adjustment_logs` đã có; bộ chuyển đổi nguồn ở `apps/api/src/dat/` (`BoChuyenDoiNguonDat`, `logic-dat.ts`).
- **Ảnh hưởng khi có nhà cung cấp:** thêm một bộ chuyển đổi mới cho định dạng file/API của họ; thường **không** đổi schema vì `dat_raw_records` giữ dữ liệu gốc. Chỉ đổi schema nếu họ có trường mà `dat_raw_records` / `dat_sessions` chưa chứa.
- **Cần bạn cung cấp:** tên nhà cung cấp, một file xuất mẫu (đã che dữ liệu cá nhân), cách đối chiếu học viên (mã học viên, số CCCD, hay tên).
- **Chọn:** ☐ Chưa có, tiếp tục import tay  ☐ Có: tên ______ , file mẫu đã gửi

### A5. Tách chương theo hạng B/C1

- **Hiện trạng:** `learning_modules.licenseClassCode` **đã nullable** (null = dùng chung B và C1), nên **schema đã đủ**. Chỗ thiếu là giao diện: form tạo chương ở Admin không có ô chọn hạng nên chương tạo từ web luôn dùng chung. Câu hỏi gắn hạng qua `QuestionLicenseClass`.
- **Ảnh hưởng:** form quản trị chương (`apps/web/src/app/admin/...`), API tạo/sửa chương trong `hoc-vien` / quản trị học liệu, lọc bài học theo hạng của học viên (`locBaiHoc` ở [hoc-vien.controller.ts:38](../apps/api/src/hoc-vien/hoc-vien.controller.ts)). **Không đổi schema.**
- **Phương án:** thêm trường chọn hạng (Dùng chung / B / C1) vào form và DTO; học viên chỉ thấy chương của hạng mình hoặc dùng chung; tiến độ BR04 tính theo chương được giao.
- **Cần bạn chốt:** cần tách ngay không, hay giữ dùng chung vì hai hạng học cùng bộ 600 câu?
- **Chọn:** ☐ Làm  ☐ Giữ dùng chung

### A6. Chặn đăng ký khi đợt đủ sĩ số

- **Hiện trạng:** `intakes.capacity` có; số chỗ còn tính từ số đăng ký (không lưu riêng); **chưa chặn** khi đủ. `capacity` được dùng ở `tuyen-sinh.controller.ts` (tạo đợt, dòng 142; hiển thị, dòng 523) và `cong-khai.controller.ts`.
- **Ảnh hưởng:** luồng đăng ký công khai (`tuyen-sinh-cong-khai.controller.ts`), trang `/dang-ky` và `/lich-khai-giang`. **Không đổi schema.**
- **Phương án:** khi đăng ký, đếm các hồ sơ đang giữ chỗ của đợt trong **cùng giao dịch** với bước tạo hồ sơ (để hai người đăng ký cùng lúc không vượt sĩ số); đủ chỗ thì trả lỗi 409 kèm thông báo rõ và web gợi ý đợt kế tiếp. Cần chốt hồ sơ nào được tính là "giữ chỗ" (xem câu hỏi dưới) và "khai giảng ngày 1–15" ([DATABASE.md](DATABASE.md) mục còn mở) nghĩa là gì với một đợt.
- **Cần bạn chốt:** hồ sơ ở trạng thái nào thì giữ chỗ (mới đăng ký, đã tư vấn, đã đóng cọc…)? Đợt đầy thì chặn hẳn hay cho vào danh sách chờ?
- **Chọn:** ☐ Chặn hẳn  ☐ Danh sách chờ  ☐ Chưa làm

### Các mục chưa chốt khác (không đổi schema)

| Mục | Nguồn | Ghi chú | Chọn |
| --- | --- | --- | --- |
| Dữ liệu nhập tay đã xác minh có tính vào tiến độ DAT chính thức không | BUSINESS_RULES (BR12) | Đã chốt 18/12/2026: tính mọi phiên `VERIFIED` (gồm `MANUAL`); GV nhập lưu thẳng `VERIFIED` | ☑ **Tính**  ☐ Không |
| Giờ B số sàn được chạy xe số tự động, theo giai đoạn nào | BUSINESS_RULES | **CHỜ XÁC MINH** (văn bản gốc) | ______ |
| Giáo viên được đề xuất đổi lịch thực hành không | BUSINESS_RULES | Đã có bảng `teacher_requests` | ☐ Có  ☐ Không |
| Thời hạn bảo lưu phần đã đạt khi thi lại | BR22 | **CHỜ XÁC MINH** | ______ |
| Chuyển học viên sang lớp khác | PROGRESS | Chưa có luồng nào; cần ai được đổi, tiến độ và phân công giữ thế nào, rà trùng giờ | ☐ Làm  ☐ Không |
| Ghi chú thời điểm đóng (`dueNote`) đọc theo gói, đổi thì hồ sơ cũ đổi theo | PROGRESS | Muốn giữ nguyên bản cũ thì đổi schema | ☐ Giữ  ☐ Đổi |
| Tìm tin có dấu/không dấu với nhiều bài | PROGRESS | Hiện lọc ở bộ nhớ, tối đa 50 kết quả; nhiều bài thì cần `unaccent` | ☐ Chưa cần  ☐ Làm |
| 12 chỗ gắn CHỜ XÁC MINH trên web | [DANH_SACH_CHO_XAC_MINH.md](DANH_SACH_CHO_XAC_MINH.md) | Đối chiếu văn bản gốc rồi bỏ nhãn | ☐ Đã đối chiếu |

## Phần B. Danh sách tài nguyên thật cần thay thế

Mỗi dòng: thứ đang dùng tạm, file chứa nó, nơi dùng (từ đồ thị), và bạn cần đưa gì. Giá trị lưu ở database (Admin nhập ở trang quản trị thiết lập) thì **không** sửa code.

| # | Thứ đang tạm | File | Nơi dùng | Bạn cần đưa |
| --- | --- | --- | --- | --- |
| B1 | Logo khiên MH do AI vẽ tạm | [apps/web/public/logo.svg](../apps/web/public/logo.svg) | `chrome.tsx` dòng 63 (đầu trang), 159 (chân trang), `app/thi-thu/lam-bai/page.tsx` | Logo thật (SVG hoặc PNG). Cách nhanh: Admin nhập `logo_url` (link https), web dùng ngay, không sửa code |
| B2 | Biểu tượng tab trình duyệt | [apps/web/src/app/icon.svg](../apps/web/src/app/icon.svg) | Next.js tự dùng làm favicon | Bản vuông của logo thật |
| B3 | 13 ảnh minh họa Pexels (miễn phí, không ghi "ảnh minh họa" theo quyết định của bạn) | [apps/web/public/images/minh-hoa/](../apps/web/public/images/minh-hoa/) (`bai-danh-so`, `duong-pho`, `man-hinh-dan-duong`, `nam-lai-xe`, `nam-xe-co`, `nu-ao-dai`, `nu-ben-xe`, `nu-lai-xe`, `pho-sai-gon`, `san-xe`, `tay-lai`, `xe-tai-can-tho`, `xe-tai-duong-deo`) | Khai báo ở [anh.tsx](../apps/web/src/components/anh.tsx) dòng 5–17, dùng ở trang chủ và trang khóa học. Nguồn: [ANH_MINH_HOA.md](ANH_MINH_HOA.md) | Ảnh thật của sân tập, xe, giáo viên (ghi rõ cho phép dùng). Thay file cùng tên hoặc sửa đường dẫn trong `anh.tsx` |
| B4 | Dữ liệu mẫu: 3 số liệu ("10 năm", "98%", "4,8/5"), 5 giáo viên, 6 đánh giá | [apps/web/src/lib/demo.ts](../apps/web/src/lib/demo.ts) | Nhập bởi [(site)/page.tsx](../apps/web/src/app/(site)/page.tsx) dòng 18 (dải số liệu, nhãn sao) và [components/demo-blocks.tsx](../apps/web/src/components/demo-blocks.tsx) dòng 1 (đội ngũ, đánh giá), dùng thêm ở `course-page.tsx` dòng 5 | Số liệu, danh sách giáo viên và đánh giá **thật** có đồng ý của người viết. Chưa có thì giữ tắt trên production (không đặt `NEXT_PUBLIC_DEMO=1`) |
| B5 | Hotline `0813 005 590`, địa chỉ `20B/8 Khóm 21, Phường Bạc Liêu, Tỉnh Cà Mau`, giờ làm việc "Linh hoạt, gọi trước khi đến", tên giáo viên Lê Trần Gia Huy | [apps/api/prisma/seed.ts](../apps/api/prisma/seed.ts) dòng 44–53 (`settings`) | Đọc qua `getSiteInfo()` ([api.ts](../apps/web/src/lib/api.ts) dòng 44–47, 78–79) rồi hiện ở `chrome.tsx` | Xác nhận đúng. Sửa ở Admin (seed dùng `update: {}` nên không ghi đè giá trị đã sửa) |
| B6 | Email của trung tâm | Khóa `email` trong thiết lập; hiện ở [chrome.tsx:41](../apps/web/src/components/chrome.tsx). Khai báo ô nhập ở [cms.ts](../apps/web/src/lib/cms.ts) | Chân trang, liên hệ | Địa chỉ email thật; Admin nhập |
| B7 | Facebook | Khóa `facebook` (phải bắt đầu bằng `https://`); hiện ở [chrome.tsx:167](../apps/web/src/components/chrome.tsx) | Chân trang | Link trang Facebook thật; Admin nhập |
| B8 | Zalo (đang dùng hotline làm số Zalo) | Khóa `zalo`; dự phòng ở [api.ts:79](../apps/web/src/lib/api.ts); nút ở [chrome.tsx:178-187](../apps/web/src/components/chrome.tsx), [ui.tsx:71-75](../apps/web/src/components/ui.tsx) | Nút nổi, nút trang liên hệ | Xác nhận số 0813 005 590 có Zalo, hoặc cho số/link khác |
| B9 | Email nhận thông báo đăng ký và SMTP | Biến môi trường `ADMIN_NOTIFY_EMAIL`, `SMTP_*` ở API | `tuyen-sinh/gui-mail-dang-ky`, `mail.ts` | Điền thẳng trên Render (không gửi qua chat) |
| B10 | Số tài khoản ngân hàng, đánh giá Google, tỉ lệ đậu thật | Chưa có (đã chủ động không làm) | — | Dữ liệu thật nếu muốn hiện |

### Đã kiểm tra: dữ liệu mẫu tự ẩn trên production

`DEMO` ở [demo.ts:4](../apps/web/src/lib/demo.ts) = `NEXT_PUBLIC_DEMO === "1"` hoặc (`NODE_ENV !== "production"` và `NEXT_PUBLIC_DEMO !== "0"`). Build production không đặt biến này: bản build ngày 15/12/2026 không còn chuỗi mẫu trong trang dựng sẵn hay gói trình duyệt (chuỗi chỉ còn trong gói máy chủ, không gửi tới khách). Chi tiết ở [HUONG_DAN_DEPLOY_THUC_TE.md](HUONG_DAN_DEPLOY_THUC_TE.md).
