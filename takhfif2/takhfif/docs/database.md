# طراحی دیتابیس

پیشنهاد: PostgreSQL با Drizzle ORM. نام جدول‌ها و فیلدها انگلیسی است.

**قراردادها:**
- کلید اصلی: `uuid` (یا `bigint` برای جدول‌های پرحجم)؛ شماره سفارش جداگانه و غیرقابل حدس.
- مبلغ‌ها: عدد صحیح `bigint` (واحد کوچک؛ ریال، طبق سؤال باز). هرگز `float`.
- زمان‌ها: `timestamptz` به UTC؛ نمایش شمسی در UI.
- وضعیت‌ها: `text` همراه `CHECK` یا enum پستگرس.
- حذف نرم‌افزاری (`deleted_at`) برای موجودیت‌های اصلی در صورت نیاز؛ داده مالی هرگز حذف نمی‌شود.

---

## ۱. نمودار ER

```mermaid
erDiagram
    users ||--o{ businesses : "owns"
    users ||--o{ orders : "places"
    users ||--o{ reviews : "writes"
    users ||--o{ audit_logs : "acts"
    cities ||--o{ businesses : "located_in"
    categories ||--o{ businesses : "classified_as"
    categories ||--o{ offers : "classified_as"
    categories ||--o{ categories : "parent_of"
    businesses ||--o{ business_documents : "has"
    businesses ||--o{ offers : "publishes"
    businesses ||--o{ settlements : "receives"
    offers ||--o{ orders : "ordered_in"
    orders ||--o{ payments : "paid_by"
    orders ||--o{ vouchers : "generates"
    orders ||--o{ refunds : "refunded_by"
    payments ||--o{ refunds : "refunds"
    vouchers ||--o| reviews : "reviewed_by"
    settlements ||--o{ settlement_items : "contains"
    vouchers ||--o| settlement_items : "settled_in"

    users {
        uuid id PK
        string mobile UK
        string full_name
        string email
        string role "customer business_owner admin"
        string status "active blocked"
        string password_hash "فقط ادمین"
        timestamptz created_at
    }
    cities {
        int id PK
        string name
        string slug UK
        bool is_active
    }
    categories {
        int id PK
        int parent_id FK
        string name
        string slug UK
        bool is_active
        int sort_order
    }
    businesses {
        uuid id PK
        uuid owner_id FK
        int city_id FK
        int category_id FK
        string name
        string slug UK
        text description
        text address
        decimal lat
        decimal lng
        string phone
        string iban "شماره شبا"
        string status "pending_review approved rejected suspended"
        string reject_reason
        decimal commission_percent "اختیاری برای استثنا"
        timestamptz approved_at
        timestamptz created_at
    }
    business_documents {
        uuid id PK
        uuid business_id FK
        string type "license national_id photo"
        string storage_key
        string mime_type
        int size_bytes
        timestamptz uploaded_at
    }
    offers {
        uuid id PK
        uuid business_id FK
        int category_id FK
        string title
        string slug UK
        text description
        text terms
        bigint original_price
        decimal discount_percent
        bigint final_price
        int capacity_total
        int capacity_sold
        int capacity_reserved
        int max_per_order
        timestamptz sale_starts_at
        timestamptz sale_ends_at
        timestamptz voucher_expires_at
        string status "draft active paused ended"
        string search_text
        timestamptz created_at
    }
    orders {
        uuid id PK
        string order_number UK
        uuid user_id FK
        uuid offer_id FK
        uuid business_id FK
        int quantity
        bigint unit_original_price "snapshot"
        decimal discount_percent "snapshot"
        bigint unit_price "snapshot"
        bigint total_amount "snapshot"
        decimal commission_percent "snapshot"
        bigint commission_amount "snapshot"
        bigint business_amount "snapshot"
        string offer_title "snapshot"
        string business_name "snapshot"
        string status "pending_payment paid failed cancelled refunded"
        string cancel_reason
        timestamptz reserved_until
        timestamptz paid_at
        timestamptz created_at
    }
    payments {
        uuid id PK
        uuid order_id FK
        string gateway "نام درگاه"
        string idempotency_key UK
        string gateway_ref "authority یا token"
        string gateway_tx_id "شماره مرجع نهایی"
        bigint amount
        string status "initiated redirected verified failed unknown"
        string card_pan_masked
        jsonb raw_request
        jsonb raw_response
        timestamptz verified_at
        timestamptz created_at
    }
    vouchers {
        uuid id PK
        uuid order_id FK
        uuid offer_id FK
        uuid business_id FK
        uuid user_id FK
        int unit_index
        string code UK
        string status "active redeemed expired cancelled"
        timestamptz expires_at
        timestamptz redeemed_at
        uuid redeemed_by FK
        timestamptz created_at
    }
    refunds {
        uuid id PK
        uuid order_id FK
        uuid payment_id FK
        bigint amount
        string reason
        string status "requested approved processing succeeded failed rejected"
        string requested_by "customer admin system"
        string gateway_ref
        uuid decided_by FK
        timestamptz created_at
        timestamptz completed_at
    }
    reviews {
        uuid id PK
        uuid voucher_id FK "UK"
        uuid user_id FK
        uuid business_id FK
        uuid offer_id FK
        smallint rating "1 تا 5"
        text comment
        text business_reply
        string status "published hidden"
        timestamptz created_at
    }
    settlements {
        uuid id PK
        uuid business_id FK
        bigint gross_amount
        bigint commission_amount
        bigint adjustments "کسر بدهی یا بازگشت"
        bigint net_amount
        string status "pending paid"
        string bank_reference
        timestamptz period_from
        timestamptz period_to
        timestamptz paid_at
        uuid paid_by FK
        timestamptz created_at
    }
    settlement_items {
        uuid id PK
        uuid settlement_id FK
        uuid voucher_id FK "UK"
        uuid order_id FK
        bigint amount
    }
    audit_logs {
        bigint id PK
        uuid actor_id FK
        string actor_role
        string action
        string entity_type
        string entity_id
        jsonb before
        jsonb after
        string ip
        string user_agent
        timestamptz created_at
    }
```

> جدول‌های کمکی بدون نمایش در نمودار: `otp_codes` (hash کد، موبایل، انقضا، تعداد تلاش)، `sessions`، `settings` (کمیسیون پیش‌فرض، timeout رزرو، دوره نگهداری)، `offer_images`، `notifications_outbox`.

---

## ۲. توضیح جدول‌ها

| جدول | توضیح |
|---|---|
| `users` | همه کاربران: مشتری، صاحب کسب‌وکار، ادمین. ورود اصلی با موبایل؛ `password_hash` فقط برای ادمین. |
| `businesses` | پروفایل کسب‌وکار، وضعیت تأیید، شماره شبا (برای تسویه) و کمیسیون اختصاصی اختیاری. |
| `business_documents` | مدارک آپلودی؛ فقط مسیر در storage خصوصی ذخیره می‌شود. |
| `categories` | دسته‌بندی سلسله‌مراتبی (استخر، ماساژ، آرایشگاه و ...). |
| `cities` | شهرها برای فیلتر و سئو. |
| `offers` | خدمت/آفر قابل فروش با قیمت، درصد تخفیف، ظرفیت و تاریخ‌ها. |
| `orders` | هر خرید. شامل snapshot کامل قیمت، تخفیف و کمیسیون. |
| `payments` | هر تلاش پرداخت با درگاه؛ یک سفارش ممکن است چند تلاش داشته باشد. |
| `refunds` | درخواست و نتیجه بازگشت وجه (جدا از `payments` برای ردیابی دقیق). |
| `vouchers` | کدهای تخفیف؛ به ازای هر عدد خریداری‌شده یک ردیف. |
| `reviews` | نظر و امتیاز؛ حداکثر یک نظر برای هر کد استفاده‌شده. |
| `settlements` | تسویه مالی با کسب‌وکار در یک بازه. |
| `settlement_items` | کدهای شامل هر تسویه؛ تضمین می‌کند هر کد فقط یک بار تسویه شود. |
| `audit_logs` | لاگ غیرقابل ویرایش عملیات حساس (تأیید کسب‌وکار، ابطال کد، تسویه، بازگشت وجه، ورود ادمین). |

---

## ۳. ایندکس‌ها و محدودیت‌ها

### محدودیت‌های یکتایی (Unique)

| جدول | محدودیت | هدف |
|---|---|---|
| `users` | `UNIQUE(mobile)` | یک حساب برای هر شماره |
| `orders` | `UNIQUE(order_number)` | شماره سفارش غیرقابل تکرار |
| **`vouchers`** | **`UNIQUE(code)`** | **هیچ‌دو کدی یکسان نباشد (سراسری، نه فقط در یک آفر)** |
| `vouchers` | `UNIQUE(order_id, unit_index)` | جلوگیری از تولید دوباره کد در callback تکراری |
| `payments` | `UNIQUE(idempotency_key)` | جلوگیری از ساخت تراکنش تکراری |
| `payments` | `UNIQUE(gateway, gateway_ref)` | هر token درگاه فقط یک بار |
| `payments` | `UNIQUE(gateway, gateway_tx_id)` جزئی (`WHERE gateway_tx_id IS NOT NULL`) | یک تراکنش بانکی فقط برای یک سفارش |
| `reviews` | `UNIQUE(voucher_id)` | یک نظر برای هر خرید |
| `settlement_items` | `UNIQUE(voucher_id)` | هر کد فقط یک بار تسویه شود |
| `refunds` | `UNIQUE(order_id)` جزئی `WHERE status IN (requested, approved, processing, succeeded)` | جلوگیری از بازگشت وجه دوباره |
| `businesses` / `offers` / `categories` / `cities` | `UNIQUE(slug)` | آدرس‌های سئو |

### ایندکس‌ها

| جدول | ایندکس | کاربرد |
|---|---|---|
| `offers` | `(status, sale_ends_at)` جزئی `WHERE status='active'` | فهرست آفرهای فعال |
| `offers` | `(category_id, status)` و `(business_id, status)` | فیلتر دسته و پنل کسب‌وکار |
| `offers` | GIN با `pg_trgm` روی `title` و `search_text` | جستجوی تقریبی فارسی |
| `offers` | `(final_price)` | مرتب‌سازی قیمت |
| `businesses` | `(city_id, category_id, status)` | فیلتر شهر و دسته |
| `orders` | `(user_id, created_at DESC)` | فهرست سفارش‌های من |
| `orders` | `(business_id, status, created_at DESC)` | فروش کسب‌وکار |
| `orders` | `(status, reserved_until)` جزئی `WHERE status='pending_payment'` | job پاک‌سازی رزروهای منقضی |
| `vouchers` | `(user_id, status)` و `(business_id, status)` | کدهای من و پنل کسب‌وکار |
| `vouchers` | `(status, expires_at)` جزئی `WHERE status='active'` | job انقضا |
| `payments` | `(order_id)` و `(status, created_at)` | بررسی تراکنش‌های معلق |
| `settlements` | `(business_id, status)` | تسویه‌های کسب‌وکار |
| `reviews` | `(business_id, status, created_at DESC)` و `(offer_id)` | نمایش نظرات و محاسبه میانگین |
| `audit_logs` | `(entity_type, entity_id)` و `(actor_id, created_at)` | پیگیری رویدادها |

### جستجوی فارسی
- نرمال‌سازی هنگام ذخیره: تبدیل «ي ك» عربی به «ی ک»، حذف اعراب و نیم‌فاصله اضافی، تبدیل ارقام فارسی و عربی به لاتین در ستون `search_text`.
- MVP: `pg_trgm` + `ILIKE`. در صورت نیاز بعداً Meilisearch یا Elasticsearch.
- فیلترهای ساده (شهر، دسته، قیمت) با ایندکس‌های معمولی.

### ویژگی‌های کد تخفیف
- طول ۱۰ کاراکتر یا بیشتر از الفبای بدون حروف مشابه (حذف `0 O 1 I L`)؛ تولید با CSPRNG (`crypto.randomBytes`)، نه `Math.random` یا شمارنده.
- فضای حدس‌زدنی بسیار بزرگ + rate limit روی تأیید.
- در صورت برخورد (collision) با `UNIQUE` تلاش مجدد.
- کد هرگز در URL یا لاگ عادی ثبت نشود (در لاگ فقط ۴ کاراکتر آخر).

---

## ۴. ذخیره قیمت، تخفیف و کمیسیون در سفارش (Snapshot)

**مشکل:** اگر کسب‌وکار قیمت یا درصد تخفیف آفر را تغییر دهد، یا ادمین کمیسیون را عوض کند، خریدهای قبلی نباید تغییر کنند.

**پیشنهاد:** هنگام ساخت سفارش، سرور مقادیر زیر را از دیتابیس می‌خواند و در `orders` کپی می‌کند:

| فیلد | توضیح |
|---|---|
| `unit_original_price` | قیمت اصلی هر واحد |
| `discount_percent` | درصد تخفیف در لحظه خرید |
| `unit_price` | قیمت پرداختی هر واحد |
| `quantity` | تعداد |
| `total_amount` | مبلغ کل پرداختی (مرجع مقایسه با مبلغ verify درگاه) |
| `commission_percent` | درصد کمیسیون مؤثر (اختصاصی کسب‌وکار یا پیش‌فرض سراسری) |
| `commission_amount` | مبلغ کمیسیون (محاسبه‌شده و ثابت) |
| `business_amount` | سهم کسب‌وکار = `total_amount - commission_amount` |
| `offer_title`، `business_name` | عنوان‌ها برای نمایش تاریخچه حتی اگر بعداً تغییر کنند |

**قوانین:**
1. محاسبه فقط سمت سرور؛ مقدار قیمت از کلاینت پذیرفته نمی‌شود.
2. گرد کردن مبلغ کمیسیون با قاعده ثابت (مثلاً گرد به پایین به ریال) و ذخیره نتیجه.
3. تسویه و گزارش‌ها فقط از مقادیر `orders` می‌خوانند، نه از `offers`/`businesses`.
4. ویرایش آفر پس از فروش: تغییر قیمت و درصد فقط روی فروش‌های بعدی اثر دارد؛ تغییر ظرفیت به کمتر از فروش‌رفته ممنوع.
5. شرایط آفر (`terms`) هم می‌تواند در سفارش به‌صورت snapshot (JSON) ذخیره شود تا اختلافات حقوقی قابل بررسی باشد (اختیاری).
6. قیمت‌های `offers.final_price` فقط یک مقدار محاسبه‌شده برای نمایش و مرتب‌سازی است.

---

## ۵. مدیریت ظرفیت و همزمانی

- ظرفیت باقی‌مانده = `capacity_total - capacity_sold - capacity_reserved`.
- رزرو هنگام ساخت سفارش با یک دستور اتمیک:
  `UPDATE offers SET capacity_reserved = capacity_reserved + :q WHERE id = :id AND status='active' AND capacity_total - capacity_sold - capacity_reserved >= :q`
  و بررسی تعداد ردیف‌های تغییرکرده.
- پرداخت موفق: انتقال از `capacity_reserved` به `capacity_sold`.
- شکست/timeout/لغو: کاهش `capacity_reserved`.
- یک `CHECK` برای جلوگیری از منفی شدن یا فراتر رفتن از ظرفیت.
- تأیید کد با `UPDATE vouchers SET status='redeemed' ... WHERE id=:id AND status='active' AND expires_at > now()`.

---

## ۶. نگهداری داده

- `audit_logs` و `payments` پاک نمی‌شوند (بر اساس الزامات قانونی نگهداری مالی؛ مدت نگهداری سؤال باز).
- `otp_codes` بعد از ۲۴ ساعت پاک می‌شود.
- مدارک کسب‌وکار فقط برای ادمین قابل مشاهده و با لینک موقت (signed URL).
