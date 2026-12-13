# ساختار دیتابیس (به‌روزشده)

پایه: `takhfif/docs/database.md` + اضافات spec جدید.

## تغییرات نسبت به نسخه قبلی

| جدول | وضعیت | تغییر |
|---|---|---|
| `ledger_entries` | 🆕 | دفتر کل دوطرفه append-only |
| `offer_slots` | 🆕 | ظرفیت زمان‌دار (روز/ساعت) |
| `reservations` | 🆕 | رزرو مشتری برای slot |
| `disputes` | 🆕 | اختلاف بین مشتری و کسب‌وکار |
| `dispute_messages` | 🆕 | گفتگوی اختلاف |
| `settings` | 🆕 | تنظیمات پویای سیستم |
| `favorites` | 🆕 | علاقه‌مندی‌های مشتری |
| `contract_versions` | 🆕 | نسخه‌های قرارداد دیجیتال |
| `contract_acceptances` | 🆕 | پذیرش قرارداد توسط کسب‌وکار |
| `offers` | ✏️ | اضافه: `sale_starts_at`, `requires_reservation`, `max_per_user` |
| `orders` | ✏️ | اضافه: `tax_amount`, `gateway_fee`, `reserved_until` |
| `categories` | ✏️ | اضافه: `default_commission_percent` |
| `businesses` | ✏️ | اضافه: `lat`, `lng`, `working_hours`, `trust_score` |

## ER (جدول‌های جدید)

```mermaid
erDiagram
    ledger_entries {
        bigint id PK
        uuid tx_group
        string account
        string direction "debit|credit"
        bigint amount
        string reference_type
        string reference_id
        text description
        uuid actor_id FK
        timestamptz created_at
    }

    offer_slots {
        int id PK
        uuid offer_id FK
        date slot_date
        time start_time
        time end_time
        int capacity
        int sold
        int reserved
    }

    reservations {
        uuid id PK
        uuid order_id FK
        uuid voucher_id FK
        int offer_slot_id FK
        int quantity
        string status "confirmed|cancelled|rescheduled|no_show"
        timestamptz reserved_at
    }

    disputes {
        uuid id PK
        uuid order_id FK
        uuid reporter_id FK
        string reporter_role "customer|business"
        string category "service_not_provided|quality|no_show|bypass|other"
        text description
        string status "open|under_review|resolved_customer|resolved_business|closed"
        uuid decided_by FK
        text decision_note
        timestamptz created_at
        timestamptz resolved_at
    }

    dispute_messages {
        uuid id PK
        uuid dispute_id FK
        uuid sender_id FK
        text message
        string attachment_key
        timestamptz created_at
    }

    settings {
        string key PK
        text value
        text description
        timestamptz updated_at
        uuid updated_by FK
    }

    favorites {
        uuid id PK
        uuid user_id FK
        uuid offer_id FK
        timestamptz created_at
    }

    contract_versions {
        int id PK
        string type "business_tos|customer_tos|privacy"
        text content_md
        timestamptz published_at
    }

    contract_acceptances {
        uuid id PK
        uuid user_id FK
        int contract_version_id FK
        string ip
        timestamptz accepted_at
    }

    offers ||--o{ offer_slots : "has"
    offer_slots ||--o{ reservations : "reserved_in"
    orders ||--o{ reservations : "has"
    orders ||--o{ disputes : "about"
    disputes ||--o{ dispute_messages : "has"
    users ||--o{ favorites : "likes"
    offers ||--o{ favorites : "liked_by"
    users ||--o{ contract_acceptances : "accepts"
    contract_versions ||--o{ contract_acceptances : "accepted_by"
```

## تنظیمات (`settings`) — مقادیر اولیه

| key | value | توضیح |
|---|---|---|
| `default_commission_percent` | `15` | کمیسیون پیش‌فرض کلی |
| `reservation_timeout_minutes` | `15` | مدت نگه‌داشتن ظرفیت قبل از پرداخت |
| `settlement_hold_days` | `3` | دوره نگهداری بعد از استفاده |
| `settlement_schedule` | `weekly` | برنامه تسویه |
| `max_voucher_expiry_days` | `90` | حداکثر مدت انقضای کد |
| `cancel_free_hours` | `24` | لغو رایگان تا X ساعت |
| `cancel_fee_percent` | `15` | جریمه لغو بعد از مهلت |
| `tax_rate_percent` | `10` | مالیات بر ارزش افزوده روی کمیسیون |
| `min_settlement_amount` | `1000000` | حداقل مبلغ تسویه (ریال) |
| `show_real_stats` | `false` | نمایش آمار واقعی در صفحه اصلی (feature flag) |

> همه نرخ‌ها از این جدول خوانده می‌شوند، نه ثابت در کد.
