# طراحی ظرفیت زمان‌دار و قفل همزمانی

## ۱. دو نوع آفر

| نوع | مثال | رزرو | ظرفیت |
|---|---|---|---|
| **بدون رزرو** | استخر ورود آزاد | ❌ | فقط ظرفیت کل (`offers.capacity_total`) |
| **با رزرو** | ماساژ، رستوران | ✅ | ظرفیت به تفکیک slot (`offer_slots`) |

## ۲. جدول `offer_slots` (ظرفیت زمان‌دار)

```sql
CREATE TABLE offer_slots (
    id              SERIAL PRIMARY KEY,
    offer_id        UUID NOT NULL REFERENCES offers(id),
    slot_date       DATE NOT NULL,
    start_time      TIME NOT NULL,
    end_time        TIME NOT NULL,
    capacity        INT NOT NULL CHECK (capacity >= 0),
    sold            INT NOT NULL DEFAULT 0 CHECK (sold >= 0),
    reserved        INT NOT NULL DEFAULT 0 CHECK (reserved >= 0),
    CHECK (sold + reserved <= capacity),
    UNIQUE (offer_id, slot_date, start_time)
);

CREATE INDEX idx_slots_offer_date ON offer_slots(offer_id, slot_date)
    WHERE sold + reserved < capacity;
```

## ۳. رزرو ظرفیت — الگوی اتمیک

### آفر بدون رزرو (فقط ظرفیت کل):

```sql
UPDATE offers
SET capacity_reserved = capacity_reserved + :qty
WHERE id = :offerId
  AND status = 'active'
  AND capacity_total - capacity_sold - capacity_reserved >= :qty
RETURNING *;
-- اگر 0 ردیف → ظرفیت تمام
```

### آفر با رزرو (slot):

```sql
UPDATE offer_slots
SET reserved = reserved + :qty
WHERE id = :slotId
  AND offer_id = :offerId
  AND capacity - sold - reserved >= :qty
RETURNING *;
```

هر دو در **یک transaction** با ساخت سفارش و ثبت ledger.

## ۴. جدول `reservations`

```sql
CREATE TABLE reservations (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id        UUID NOT NULL REFERENCES orders(id),
    voucher_id      UUID REFERENCES vouchers(id),
    offer_slot_id   INT NOT NULL REFERENCES offer_slots(id),
    quantity        INT NOT NULL,
    status          TEXT NOT NULL DEFAULT 'confirmed',
        -- confirmed | cancelled | rescheduled | no_show
    reserved_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    cancelled_at    TIMESTAMPTZ,
    UNIQUE (voucher_id, offer_slot_id)
);
```

## ۵. آزادسازی ظرفیت

### timeout رزرو (سفارش پرداخت‌نشده):

```sql
-- job هر ۱ دقیقه:
UPDATE offers
SET capacity_reserved = capacity_reserved - o.quantity
FROM orders o
WHERE o.offer_id = offers.id
  AND o.status = 'pending_payment'
  AND o.reserved_until < now();

-- + بروزرسانی وضعیت سفارش:
UPDATE orders
SET status = 'cancelled', cancel_reason = 'payment_timeout'
WHERE status = 'pending_payment'
  AND reserved_until < now();
```

### بازگشت وجه:

- کد `active` → آزادسازی `capacity_sold` (اگر مهلت فروش نگذشته)
- کد `redeemed` → بدون آزادسازی (خدمت ارائه شده)

## ۶. جلوگیری از oversell

1. **UPDATE اتمیک با شرط** (بالا) — اصلی‌ترین خط دفاع
2. **CHECK constraint** — `sold + reserved <= capacity` در سطح دیتابیس
3. **Serializable isolation** یا `SELECT ... FOR UPDATE` برای موارد پیچیده‌تر
4. **تست همزمانی** — ۱۰ درخواست همزمان برای آخرین ظرفیت

## ۷. جریان رزرو مشتری

```mermaid
flowchart TD
    A[مشتری صفحه آفر را باز می‌کند] --> B{آفر نیاز به رزرو دارد؟}
    B -- خیر --> C[انتخاب تعداد و خرید]
    B -- بله --> D[نمایش تقویم و slotهای خالی]
    D --> E[انتخاب روز و ساعت]
    E --> F[ارسال offerId + slotId + quantity]
    F --> G[رزرو اتمیک slot + ساخت سفارش]
    G --> H[پرداخت]
    H --> I{پرداخت موفق؟}
    I -- بله --> J[تأیید رزرو + تولید کد]
    I -- خیر --> K[آزادسازی slot]
```

## ۸. تغییر یا لغو رزرو

- مجاز تا X ساعت قبل از slot (قابل تنظیم در `settings`)
- تغییر = لغو رزرو قدیم + رزرو slot جدید (در یک transaction)
- لغو = آزادسازی slot + (بازگشت وجه طبق سیاست)
