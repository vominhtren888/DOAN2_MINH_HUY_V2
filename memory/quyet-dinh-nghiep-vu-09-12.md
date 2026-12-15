---
name: quyet-dinh-nghiep-vu-09-12
description: "Quyết định nghiệp vụ chốt 09/12/2026: trung tâm không tổ chức thi, đề B/C1 quy định cũ, kết quả Đậu/Thi lại, bỏ C1 số tự động, CCCD chỉ Admin"
metadata:
  node_type: memory
  type: project
  originSessionId: c30076b4-6710-4126-a1e7-26713fb3e1c4
  modified: 2026-12-09T14:33:13.787Z
---

Chốt 09/12/2026, ghi ở docs/BUSINESS_RULES.md BR17, BR19 đến BR24 (V2 đã sửa theo).

- Trung tâm liên kết với Trường, không tổ chức kỳ thi chính thức; chỉ quản lý tiến độ rồi bàn giao danh sách.
- Đề thi thử theo quy định cũ cho cả hai hạng, không áp mốc 1/3/2027: B 30 câu/20 phút/đạt 27; C1 35 câu/22 phút/đạt 32. Một bộ 600 câu dùng chung (đã nạp Neon); B 20 bộ đề, C1 18 bộ đề lặp câu.
- Kết quả: Đậu / Thi lại ("Chưa đạt"), bỏ "Rớt". Báo qua thông báo trên web.
- C1 chỉ số sàn, bỏ gói C1 số tự động. Chỉ Admin xem CCCD đầy đủ.
- Lệch chưa giải quyết: giờ DAT (docs/seed 12/20/24 giờ, bản người dùng gửi 24/40/48).

**Why:** người dùng trả lời 5 câu chờ xác nhận.
**How to apply:** code chưa sửa theo (schema enum, seed, CCCD API); làm sau khi người dùng duyệt. Xem [[nguon-du-lieu-file-chot]].
