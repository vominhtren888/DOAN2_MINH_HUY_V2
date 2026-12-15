---
name: khong-dung-neon
description: Từ 16/12/2026 người dùng quyết không dùng Neon nữa; DB là PostgreSQL cục bộ
metadata:
  type: project
---

Người dùng quyết định (16/12/2026): không dùng Neon nữa. Database là PostgreSQL cục bộ `localhost:5432/minh_huy`.

**Why:** người dùng chạy DB cục bộ; Neon chỉ còn là lịch sử.
**How to apply:** không chạy migration, seed hay script nào lên Neon, không nhắc "chờ áp lên Neon" như việc cần làm. Migration áp bằng `prisma migrate deploy`/`migrate dev` trên DB local. Vẫn không mở `.env`, không `db push`, không `migrate reset`.
