# ERD

**Phạm vi:** sơ đồ 16 bảng tuyển sinh, học phí, nội dung. Sơ đồ 28 bảng đào tạo, thực hành, DAT, thông báo: [DATABASE.md](DATABASE.md) mục 11.3.

Chi tiết cột: [schema.prisma](../apps/api/prisma/schema.prisma). Giải thích: [DATABASE.md](DATABASE.md).

## Đào tạo, đăng ký, thanh toán

```mermaid
erDiagram
    license_classes ||--o{ courses : "gồm gói"
    license_classes ||--o{ dat_requirements : "mốc DAT"
    license_classes ||--o{ intakes : "mở đợt"
    license_classes |o--o{ consultations : "quan tâm"
    courses ||--o{ fee_installments : "chia đợt"
    courses ||--o{ registrations : "được chọn"
    intakes |o--o{ registrations : "xếp vào"
    registrations ||--o{ registration_logs : "lịch sử"
    registrations ||--o{ payments : "đóng tiền"
    users |o--o{ registration_logs : "đổi trạng thái"
    users |o--o{ payments : "ghi tiền mặt"

    license_classes {
        string code PK "B, C1"
        int minAge
    }
    dat_requirements {
        string licenseClassCode PK, FK
        enum transmission PK
        int minKm
        int minHours
        boolean requiresNight
    }
    courses {
        int id PK
        string licenseClassCode FK "unique cùng transmission"
        enum transmission
        int tuition
    }
    fee_installments {
        int id PK
        int courseId FK "unique cùng order"
        int order
        int amount
    }
    intakes {
        int id PK
        string licenseClassCode FK "unique cùng startDate"
        date startDate
        int capacity
        enum status
    }
    registrations {
        int id PK
        string code UK
        string phone
        date birthDate
        string nationalId "đã mã hóa"
        string nationalIdHash "HMAC"
        int_array feeSchedule
        int courseId FK
        int intakeId FK "null được"
        enum status
    }
    registration_logs {
        int id PK
        int registrationId FK
        int changedById FK
        enum oldStatus
        enum newStatus
    }
    consultations {
        int id PK
        string licenseClass FK "null được"
        string phone
        datetime consentAt
    }
    payments {
        int id PK
        int registrationId FK
        int recordedById FK
        int orderCode UK
        int installment "null = đóng đủ"
        int amount
        enum channel
        enum status
        json webhookData
    }
    users {
        int id PK
        string email UK
        enum role
        boolean isActive
    }
```

## Nội dung, thi thử, thiết lập

```mermaid
erDiagram
    categories ||--o{ posts : "chứa"
    questions ||--o{ answers : "có"

    categories {
        int id PK
        string slug UK
    }
    posts {
        int id PK
        string slug UK
        int categoryId FK
        datetime publishedAt "null = bản nháp"
    }
    faqs {
        int id PK
        string group
        int order
    }
    questions {
        int id PK
        boolean isCritical "câu điểm liệt"
    }
    answers {
        int id PK
        int questionId FK
        boolean isCorrect
    }
    settings {
        string key PK
        string value
    }
```

## Xóa dữ liệu

| Xóa | Kéo theo |
| --- | --- |
| `courses` | xóa `fee_installments`; bị chặn nếu còn `registrations` |
| `questions` | xóa `answers` |
| `registrations` | xóa `registration_logs`; bị chặn nếu có `payments` |
| `intakes` | `registrations.intakeId` về null |
| `users` | `changedById`, `recordedById` về null (nên khóa `isActive` thay vì xóa) |
| `license_classes`, `categories` | bị chặn nếu còn khóa học, đợt khai giảng, bài viết |
