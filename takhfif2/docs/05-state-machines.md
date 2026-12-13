# نمودارهای وضعیت (به‌روزشده)

پایه: `takhfif/docs/state-machines.md` — اضافات: رزرو و اختلاف.

## اضافه‌شده نسبت به نسخه قبلی

### ۵. رزرو (reservations.status)

```mermaid
stateDiagram-v2
    [*] --> confirmed: پرداخت موفق + انتخاب slot
    confirmed --> cancelled: لغو مشتری یا بازگشت وجه
    confirmed --> rescheduled: تغییر زمان توسط مشتری
    confirmed --> no_show: مشتری حاضر نشد
    rescheduled --> confirmed: slot جدید تأیید شد
    rescheduled --> cancelled: لغو
    cancelled --> [*]
    no_show --> [*]
```

| رویداد | از | به | شرط |
|---|---|---|---|
| پرداخت موفق و slot انتخاب‌شده | — | `confirmed` | slot ظرفیت دارد |
| لغو مشتری | `confirmed` | `cancelled` | تا X ساعت قبل از slot |
| بازگشت وجه | `confirmed` | `cancelled` | سفارش refunded |
| تغییر زمان | `confirmed` | `rescheduled` → `confirmed` | slot جدید ظرفیت دارد؛ slot قبلی آزاد |
| مشتری حاضر نشد | `confirmed` | `no_show` | ثبت توسط کسب‌وکار یا سیستم |

### ۶. اختلاف (disputes.status)

```mermaid
stateDiagram-v2
    [*] --> open: ثبت اختلاف توسط مشتری یا کسب‌وکار
    open --> under_review: بررسی ادمین
    under_review --> resolved_customer: تصمیم به نفع مشتری
    under_review --> resolved_business: تصمیم به نفع کسب‌وکار
    under_review --> open: درخواست اطلاعات بیشتر
    resolved_customer --> closed: اجرای تصمیم
    resolved_business --> closed: اجرای تصمیم
    closed --> [*]
```

| رویداد | از | به | اثر |
|---|---|---|---|
| ثبت اختلاف | — | `open` | تعلیق تسویه سفارش مرتبط |
| شروع بررسی | `open` | `under_review` | ادمین پیام و مدارک را بررسی |
| تصمیم به نفع مشتری | `under_review` | `resolved_customer` | بازگشت وجه + ثبت در ledger |
| تصمیم به نفع کسب‌وکار | `under_review` | `resolved_business` | ادامه تسویه عادی |
| اجرا | `resolved_*` | `closed` | ثبت لاگ |

### ۷. آفر (offers.status) — تکمیل‌شده

```mermaid
stateDiagram-v2
    [*] --> draft: ساخت توسط کسب‌وکار
    draft --> pending_review: ارسال برای تأیید
    pending_review --> active: تأیید ادمین
    pending_review --> rejected: رد ادمین
    rejected --> draft: اصلاح
    active --> paused: توقف فروش
    paused --> active: ادامه فروش
    active --> ended: اتمام ظرفیت یا مهلت فروش
    paused --> ended: اتمام مهلت
    ended --> [*]
```

> وضعیت‌های `draft` و `pending_review` و `rejected` در spec جدید اضافه شدند (نسخه قبلی فقط `active` و `paused` و `ended` داشت).

---

## یادآوری: وضعیت‌های سفارش، کد، کسب‌وکار و تسویه بدون تغییر از نسخه قبلی (`takhfif/docs/state-machines.md`)
