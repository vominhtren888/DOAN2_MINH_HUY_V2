# Danh sách mục CHỜ XÁC MINH trên web

> **15/12/2026: người dùng xác nhận các mục dưới đây đều đúng, nên đã gỡ nhãn khỏi web** (thành phần `Pending` bị xóa). Giữ danh sách này làm lịch sử; các số dòng bên dưới là của trước khi gỡ. Mục nghiệp vụ ở phần C (giờ B số sàn trên xe tự động, bảo lưu khi thi lại, điểm danh 70%) chưa được xác nhận.

Lập ngày 15/12/2026 từ `apps/web/src` (nhánh `feat/don-dep-va-sua-loi-ton-dong`). Nhãn hiện trên web là `<Pending />` ([ui.tsx:46](../apps/web/src/components/ui.tsx)), chữ **CHỜ XÁC MINH** trong khung đỏ. Mỗi dòng dưới đây là một chỗ người dùng cần đối chiếu văn bản gốc; xong thì bỏ nhãn ở chỗ đó. Nội dung liên quan hạng, thời hạn, km đọc từ database nên đổi ở database (Admin), không sửa code.

## A. Chuỗi chữ "CHỜ XÁC MINH" ghi thẳng trong mã

| File | Dòng | Nguyên văn |
| --- | --- | --- |
| [huong-dan-ho-so/page.tsx](../apps/web/src/app/(site)/huong-dan-ho-so/page.tsx) | 21 | `Yêu cầu chi tiết của từng giấy tờ (nơi khám, thời hạn, số lượng): <strong>CHỜ XÁC MINH</strong>. Vui lòng hỏi trung tâm trước khi chuẩn bị.` |
| [ui.tsx](../apps/web/src/components/ui.tsx) | 49 | Nhãn dùng chung `CHỜ XÁC MINH` (định nghĩa `Pending`) |
| [quy-dinh-moi/page.tsx](../apps/web/src/app/(site)/quy-dinh-moi/page.tsx) | 12 | Chú thích trong mã: `Chỉ bỏ nhãn CHỜ XÁC MINH khi đã đối chiếu văn bản gốc.` (không hiện trên web) |

## B. Chỗ gắn nhãn `<Pending />` (hiện trên web)

| # | Trang | File:dòng | Nội dung đang gắn nhãn |
| --- | --- | --- | --- |
| 1 | `/quy-dinh-moi` | [quy-dinh-moi/page.tsx:14](../apps/web/src/app/(site)/quy-dinh-moi/page.tsx) (nhãn ở dòng 33) | Bỏ bài sát hạch mô phỏng: "Từ 01/07/2026 không còn thi mô phỏng khi sát hạch. Mô phỏng vẫn là bài kiểm tra hoàn thành khóa tại trung tâm." Nguồn: Tiền Phong, Thông tư 17/2026/TT-BXD |
| 2 | `/quy-dinh-moi` | quy-dinh-moi/page.tsx:15 | Thi tuần tự: "Thi ô tô theo thứ tự lý thuyết, sa hình, đường trường. Đạt phần trước mới được thi phần sau." Nguồn: Tiền Phong |
| 3 | `/quy-dinh-moi` | quy-dinh-moi/page.tsx:16 | Đề lý thuyết hạng B: "Đến 28/02/2027: 30 câu, 20 phút. Từ 01/03/2027: 50 câu, 33 phút, đạt từ 45 câu." Nguồn: Tiền Phong |
| 4 | `/quy-dinh-moi` | quy-dinh-moi/page.tsx:17 | Thời hạn giấy phép hạng B và C1: "Giấy phép hạng B và C1 có thời hạn 10 năm." Nguồn: LuatVietnam |
| 5 | `/quy-dinh-moi` | quy-dinh-moi/page.tsx:18 | Điểm giấy phép lái xe: "Mỗi giấy phép có 12 điểm. Hết điểm phải chờ ít nhất 6 tháng rồi kiểm tra kiến thức pháp luật để phục hồi." Nguồn: LuatVietnam |
| 6 | `/thi-thu` | [thi-thu/page.tsx:124](../apps/web/src/app/(site)/thi-thu/page.tsx) | "Cấu trúc đề theo Quy định mới" (liên kết sang `/quy-dinh-moi`) |
| 7 | Trang chủ, khu so sánh hạng | [blocks.tsx:40](../apps/web/src/components/blocks.tsx) | Xe được lái của từng hạng (`vehicles` đọc từ database) |
| 8 | Bảng so sánh hạng | [blocks.tsx:93](../apps/web/src/components/blocks.tsx) | Cột xe được lái (`vehicles` từ database) |
| 9 | `/khoa-hoc/hang-b` | [course-page.tsx:123](../apps/web/src/components/course-page.tsx) | "Số tự động: thao tác đơn giản hơn, chỉ lái xe số tự động." |
| 10 | `/khoa-hoc/hang-b`, `/hang-c1` | course-page.tsx:126 | "Xe được lái: {vehicles}." (database) |
| 11 | `/khoa-hoc/hang-b`, `/hang-c1` | course-page.tsx:127 | "Thời hạn giấy phép: {validityYears} năm." (database, seed 10 năm) |
| 12 | `/khoa-hoc/hang-b`, `/hang-c1` | course-page.tsx:129-130 | "Chương trình: {giờ học} giờ học, {km} km thực hành." (database) |

Ghi chú: `lib/groupa.ts:11` có chuỗi "Đã nộp, chờ xác minh" là trạng thái giấy tờ của học viên, không phải nhãn pháp lý nên không nằm trong danh sách trên.

## C. Chưa chốt ở phía nghiệp vụ (không hiện nhãn trên web)

Theo [BUSINESS_RULES.md](BUSINESS_RULES.md): giờ B số sàn chạy trên xe số tự động theo giai đoạn nào; thời hạn bảo lưu phần đã đạt khi thi lại (BR22); yêu cầu dự ít nhất 70% buổi lý thuyết (điểm danh lý thuyết).
