# نمودارهای وضعیت (State Machines)

برای هر موجودیت، نمودار و جدول «رویداد ← تغییر وضعیت» آمده است. هر تغییر وضعیت باید در یک transaction دیتابیس انجام شود و در `audit_logs` ثبت شود. تغییر وضعیت غیرمجاز (مثلاً `refunded` به `paid`) باید در کد رد شود.

---

## ۱. سفارش (orders.status)

```mermaid
stateDiagram-v2
    [*] --> pending_payment: ساخت سفارش و رزرو ظرفیت
    pending_payment --> paid: verify موفق پرداخت
    pending_payment --> failed: پرداخت ناموفق یا انصراف
    pending_payment --> cancelled: timeout یا لغو قبل از پرداخت
    paid --> refunded: بازگشت وجه موفق
    paid --> cancelled: لغو توسط ادمین بدون بازگشت وجه (استثنا)
    failed --> pending_payment: تلاش مجدد با همان سفارش (اختیاری)
    failed --> [*]
    cancelled --> [*]
    refunded --> [*]
```

| وضعیت | معنی |
|---|---|
| `pending_payment` | سفارش ساخته شده، ظرفیت رزرو شده، منتظر نتیجه پرداخت |
| `paid` | پرداخت تأیید شده؛ کدها تولید شده |
| `failed` | پرداخت ناموفق بود |
| `cancelled` | لغو شد (timeout، لغو کاربر قبل پرداخت یا لغو مدیریتی) |
| `refunded` | پول به مشتری برگشت خورده |

| رویداد | از | به | اثرات جانبی |
|---|---|---|---|
| ساخت سفارش | — | `pending_payment` | کاهش اتمیک ظرفیت (یا رزرو)، ثبت snapshot قیمت و کمیسیون |
| verify موفق و مبلغ برابر | `pending_payment` | `paid` | تولید کدها، ارسال پیامک، تأیید رزرو |
| callback ناموفق یا انصراف | `pending_payment` | `failed` | آزادسازی ظرفیت |
| گذشتن زمان رزرو (job) و عدم پرداخت | `pending_payment` | `cancelled` (`reason=payment_timeout`) | آزادسازی ظرفیت |
| کاربر قبل از رفتن به درگاه منصرف شد | `pending_payment` | `cancelled` | آزادسازی ظرفیت |
| بازگشت وجه موفق | `paid` | `refunded` | کدها `cancelled`، آزادسازی ظرفیت (اگر مجاز)، اصلاح تسویه |
| پرداخت دیرهنگام بعد از timeout | `cancelled` | `paid` یا `refunded` | اگر ظرفیت هست احیا؛ وگرنه بازگشت وجه خودکار (فقط با مسیر مدیریتی و لاگ) |

> **نکته:** بازگشت وجه جزئی (بعضی کدها استفاده‌شده) در MVP وجود ندارد. اگر لازم شد، وضعیت `partially_refunded` اضافه می‌شود (سؤال باز).

---

## ۲. کد تخفیف (vouchers.status)

```mermaid
stateDiagram-v2
    [*] --> active: پرداخت سفارش موفق
    active --> redeemed: تأیید کسب‌وکار
    active --> expired: گذشتن تاریخ انقضا
    active --> cancelled: بازگشت وجه یا ابطال ادمین
    redeemed --> [*]
    expired --> [*]
    cancelled --> active: رد درخواست بازگشت وجه
    cancelled --> [*]
```

| رویداد | از | به | شرط |
|---|---|---|---|
| تولید کد پس از پرداخت | — | `active` | سفارش `paid` |
| تأیید توسط کسب‌وکار | `active` | `redeemed` | کد متعلق به آفر آن کسب‌وکار؛ `expires_at` نگذشته؛ UPDATE اتمیک `WHERE status='active'` |
| job انقضا یا بررسی هنگام استفاده | `active` | `expired` | `expires_at < now()` |
| بازگشت وجه تأییدشده یا شروع آن | `active` | `cancelled` | سفارش `refunded` یا در حال بازگشت |
| ابطال دستی ادمین | `active` | `cancelled` | ثبت دلیل در لاگ |
| رد درخواست بازگشت وجه | `cancelled` | `active` | فقط اگر لغو موقت بابت درخواست بوده و هنوز منقضی نشده |

**قوانین:**
- از `redeemed` و `expired` هیچ بازگشتی وجود ندارد.
- کد منقضی‌شده حتی اگر job اجرا نشده باشد، هنگام تأیید با مقایسه `expires_at` رد می‌شود (وضعیت مبتنی بر زمان در لحظه چک می‌شود).

---

## ۳. کسب‌وکار (businesses.status)

```mermaid
stateDiagram-v2
    [*] --> pending_review: ثبت‌نام و ارسال مدارک
    pending_review --> approved: تأیید ادمین
    pending_review --> rejected: رد ادمین
    rejected --> pending_review: ارسال مجدد مدارک اصلاح‌شده
    approved --> suspended: تعلیق توسط ادمین
    suspended --> approved: رفع تعلیق
    suspended --> rejected: لغو همکاری
    rejected --> [*]
```

| رویداد | از | به | اثر |
|---|---|---|---|
| ثبت‌نام کامل | — | `pending_review` | اعلان به ادمین؛ بدون دسترسی به ساخت آفر |
| تأیید ادمین | `pending_review` | `approved` | امکان ساخت آفر و تأیید کد |
| رد ادمین | `pending_review` | `rejected` | ثبت دلیل رد و پیامک |
| ارسال مجدد مدارک | `rejected` | `pending_review` | فقط اگر ادمین اجازه اصلاح داده باشد |
| تعلیق (شکایت، تخلف، مدارک منقضی) | `approved` | `suspended` | آفرهای فعال مخفی می‌شوند؛ فروش جدید متوقف؛ کدهای قبلاً فروخته‌شده → تصمیم دستی (سؤال باز) |
| رفع تعلیق | `suspended` | `approved` | آفرها قابل فعال‌سازی دوباره |
| لغو همکاری | `suspended` | `rejected` | بازگشت وجه کدهای فعال یا تسویه نهایی |

> **سؤال باز:** وضعیت کدهای فعال هنگام تعلیق کسب‌وکار؛ پیشنهاد: کسب‌وکار موظف به پذیرش تا انقضا، یا بازگشت وجه به‌صورت دستی.

---

## ۴. تسویه (settlements.status)

```mermaid
stateDiagram-v2
    [*] --> pending: ایجاد تسویه
    pending --> paid: ثبت پرداخت بانکی توسط ادمین
    pending --> [*]: حذف یا ابطال قبل از پرداخت
    paid --> [*]
```

| رویداد | از | به | اثر |
|---|---|---|---|
| ایجاد تسویه از آیتم‌های واجد شرایط | — | `pending` | آیتم‌ها به این تسویه قفل می‌شوند (`UNIQUE(voucher_id)` در `settlement_items`) |
| ثبت انتقال بانکی با شماره پیگیری | `pending` | `paid` | `paid_at` و `bank_reference` ثبت می‌شود؛ اطلاع‌رسانی |
| ابطال تسویه قبل از پرداخت (خطا در محاسبه) | `pending` | حذف منطقی | آیتم‌ها آزاد می‌شوند؛ ثبت لاگ |

> وضعیت `paid` غیرقابل ویرایش است. اشتباهات با ثبت ردیف اصلاحی در تسویه بعدی جبران می‌شود.
