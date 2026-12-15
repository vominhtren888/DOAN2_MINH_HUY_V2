---
name: payos-integration
description: Quy tắc tích hợp thanh toán học phí qua PayOS (@payos/node) cho dự án Minh Huy - tạo link, webhook, chống trùng, trạng thái giao dịch, test. Dùng khi viết hoặc sửa bất cứ thứ gì liên quan thanh toán.
---

# PayOS trong dự án Minh Huy

SDK `@payos/node` v2 (API dưới đây đối chiếu README bản 2.0.6). Chỉ dùng ở `apps/api`.

## Cấu hình

Biến môi trường `PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY`. Không đưa vào web, Git, log, tài liệu.

## API

```ts
const payos = new PayOS({ clientId, apiKey, checksumKey });
const link = await payos.paymentRequests.create({ orderCode, amount, description, returnUrl, cancelUrl });
const data = await payos.webhooks.verify(body); // ném lỗi nếu sai chữ ký
await payos.webhooks.confirm(webhookUrl); // đăng ký URL webhook khi triển khai
```

## Luồng bắt buộc

1. Web gửi mã đăng ký và đợt cần đóng. **Backend tự tính số tiền** từ CSDL, không nhận số tiền từ client.
2. Tạo `payments` trạng thái `PENDING` với `orderCode` duy nhất, rồi mới gọi PayOS.
3. Chỉ ghi `PAID` khi webhook đã `verify()`. Dùng dữ liệu `verify()` trả về, không dùng body thô.
4. Đối chiếu `orderCode` và `amount` với bản ghi; lệch thì không đổi trạng thái.
5. Webhook gọi trùng không được ghi nhận hai lần hay gửi hai email: cập nhật có điều kiện `status = PENDING`.
6. Trang `returnUrl` / `cancelUrl` chỉ hiển thị trạng thái đọc từ CSDL.
7. Lưu dữ liệu webhook gốc vào `webhookData`.

Trạng thái trong schema: `PENDING`, `PAID`, `CANCELLED`, `EXPIRED`. PayOS có thể trả trạng thái khác: hỏi trước khi thêm vào schema.

## Test tối thiểu

Sai chữ ký, sai số tiền, `orderCode` không tồn tại, webhook gọi trùng. Test không gọi PayOS thật.

## Triển khai

- Webhook cần URL HTTPS công khai.
- PayOS chuyển **tiền thật**: chỉ thử số tiền nhỏ và để người dùng tự thanh toán.
- CHỜ XÁC MINH trên tài liệu PayOS: giới hạn độ dài `description`.
