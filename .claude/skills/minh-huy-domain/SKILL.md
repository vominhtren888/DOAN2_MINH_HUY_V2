---
name: minh-huy-domain
description: Nghiệp vụ Trung tâm đào tạo lái xe ô tô Minh Huy - hạng B và C1, học phí, đợt đóng, lịch khai giảng, trạng thái hồ sơ, kiểm tra dữ liệu đăng ký, quy định pháp lý. Dùng khi viết code hoặc nội dung liên quan khóa học, đăng ký, học phí, thi, GPLX.
---

# Nghiệp vụ Minh Huy

Nguồn: `docs/Minh_Huy_File_Chot_Trien_Khai_v2.md` (V2) và quyết định chốt thêm ở `docs/KE-HOACH.md`. `docs/BUSINESS_RULES.md` thắng khi khác V2. Khi khác nhau, các tài liệu đó đúng. Số liệu hiển thị trên web phải đọc từ CSDL, không viết cứng.

## Trung tâm

- Trung tâm đào tạo lái xe ô tô Minh Huy
- 20B/8 Khóm 21, Phường Bạc Liêu, Tỉnh Cà Mau
- Hotline 0813 005 590; giờ làm việc: "Linh hoạt, gọi trước khi đến"
- Giáo viên: Lê Trần Gia Huy
- Chờ bổ sung (không được bịa): email, Zalo, Facebook, tên miền, sân tập, số xe, ảnh, logo, giấy phép đào tạo

## Học phí

| Hạng | Học phí | Mỗi đợt (50%) | Đã gồm |
| --- | --- | --- | --- |
| B | 16.500.000đ | 8.250.000đ | lệ phí thi, khám sức khỏe, 1 giờ sa hình |
| C1 | 18.500.000đ | 9.250.000đ | lệ phí thi, khám sức khỏe, 1 giờ sa hình |

- Số sàn và số tự động cùng giá.
- Đợt 1 ngay khi đăng ký, đợt 2 trước khi thi; đóng đủ ở đợt 1 thì không có đợt 2.
- Giờ sa hình thêm 500.000đ/giờ, không bắt buộc.
- Khai giảng "ngày 1–15 hằng tháng", học 2,5–3 tháng. Ý nghĩa chính xác của "1–15" và sĩ số lớp: chưa chốt, phải hỏi.

## Đăng ký

- Hai loại: tư vấn nhanh (họ tên, SĐT/Zalo, hạng, lời nhắn) và đăng ký khóa học (gắn đợt khai giảng, cấp mã đăng ký).
- Kiểm tra: SĐT 10 số, CCCD 12 số, đủ 18 tuổi tính đến ngày dự thi, phải đồng ý xử lý dữ liệu.
- Tra cứu bằng SĐT + mã đăng ký.
- Trạng thái tuyển sinh (BR10, `docs/DATABASE.md` mục 11.2): NEW, CONSULTED, DOCUMENTS_PENDING, DOCUMENTS_RECEIVED, APPROVED, ASSIGNED, REJECTED, CANCELLED. Trạng thái đào tạo tách riêng. `STUDYING`, `EXAMINING`, `LICENSED` còn trong enum nhưng database chặn dùng cho hồ sơ.

## Vai trò

- Đúng năm vai trò: ADMIN, CONSULTANT, ACCOUNTANT, TEACHER, STUDENT. Không dùng STAFF.
- Học viên chỉ đăng nhập bằng Gmail và mật khẩu do Admin tạo (BR09). Mỗi học viên một giáo viên tại một thời điểm (BR11).
- TEACHER chỉ truy cập học viên được phân công; STUDENT chỉ truy cập dữ liệu của mình; kiểm tra ở backend.
- Schema đã có đủ 5 vai trò và 8 trạng thái; đổi thêm cần migration được duyệt.

## Đào tạo và DAT

- Tiến độ lý thuyết = số bài hoàn thành / số bài được giao; mở bài không tính (BR04). Hoàn thành khi học viên bấm "Đã học xong" (BR14).
- Thực hành ngoài DAT: chỉ hiện số buổi đã ghi nhận, không tính phần trăm (BR15).
- Mốc DAT (BR08): B số tự động 710 km, 12 giờ; B số sàn 810 km, 20 giờ; C1 825 km, 24 giờ. CHỜ XÁC MINH văn bản gốc.
- Thi thử không phải kết quả sát hạch chính thức.
- DAT: nhà cung cấp chưa xác định. Hỗ trợ API (khi có tài liệu), Excel/CSV, nhập tay có kiểm soát. Giữ dữ liệu gốc, sửa bằng bản ghi điều chỉnh, ghi rõ nguồn và trạng thái xác minh.

## Pháp lý: toàn bộ CHỜ XÁC MINH

Các số dưới đây lấy từ báo chí và trang tổng hợp (trừ TT 17/2026 bản PDF). Chỉ bỏ nhãn khi đã đối chiếu văn bản gốc trên vbpl.vn.

- CHỜ XÁC MINH: B và C1 từ 18 tuổi, thời hạn GPLX 10 năm.
- CHỜ XÁC MINH: chương trình B 196 giờ, 950 km; C1 237 giờ (số sàn), 228 giờ (số tự động), 1.050 km.
- CHỜ XÁC MINH: lý thuyết B đến 28/2/2027 là 30 câu, 20 phút; từ 1/3/2027 là 50 câu, 33 phút, đạt 45/50.
- CHỜ XÁC MINH: từ 1/7/2026 bỏ bài sát hạch mô phỏng; thi tuần tự lý thuyết → sa hình → đường trường.
- CHỜ XÁC MINH: mô tả loại xe được lái trong `apps/api/prisma/seed.ts`.
- Chưa có nguồn, không đưa lên web: điểm đạt đề 30 câu, phí sát hạch C1, thời hạn giấy khám sức khỏe, tổng số câu của bộ đề.

Chương trình đào tạo có giờ cabin theo quy định; quản lý cabin thành hệ thống riêng nằm ngoài phạm vi.
