# دفتر کل (Ledger) و جریان مالی

## ۱. اصول

- **Append-only:** هیچ رکوردی ویرایش یا حذف نمی‌شود. اصلاح با رکورد جدید (reversal).
- **دوطرفه:** هر حرکت مالی حداقل دو ردیف: بدهکار و بستانکار. مجموع همیشه صفر.
- **حساب‌ها:**

| حساب | نوع | توضیح |
|---|---|---|
| `escrow` | دارایی | پول مشتری تا استفاده از خدمت |
| `platform_revenue` | درآمد | کمیسیون پلتفرم |
| `business_payable:{bizId}` | بدهی | مبلغ قابل تسویه به کسب‌وکار |
| `gateway_fees` | هزینه | کارمزد درگاه پرداخت |
| `tax_collected` | بدهی | مالیات جمع‌آوری‌شده |
| `customer_refund` | دارایی | بازگشت وجه به مشتری |

## ۲. جدول `ledger_entries`

```sql
CREATE TABLE ledger_entries (
    id          BIGSERIAL PRIMARY KEY,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    tx_group    UUID NOT NULL,         -- گروه تراکنش (همه ردیف‌های یک رویداد)
    account     TEXT NOT NULL,          -- نام حساب
    direction   TEXT NOT NULL CHECK (direction IN ('debit', 'credit')),
    amount      BIGINT NOT NULL CHECK (amount > 0),
    currency    TEXT NOT NULL DEFAULT 'IRR',
    reference_type TEXT NOT NULL,       -- order, payment, refund, settlement
    reference_id   TEXT NOT NULL,
    description TEXT,
    actor_id    UUID REFERENCES users(id),
    -- هرگز UPDATE/DELETE نمی‌شود
    CONSTRAINT ledger_balanced CHECK (true) -- بررسی تعادل در application layer
);

CREATE INDEX idx_ledger_account ON ledger_entries(account, created_at);
CREATE INDEX idx_ledger_ref ON ledger_entries(reference_type, reference_id);
CREATE INDEX idx_ledger_tx ON ledger_entries(tx_group);
```

## ۳. مثال عددی: خرید آفر ماساژ

**فرضیات:**
- قیمت اصلی: ۱٬۴۰۰٬۰۰۰ تومان
- تخفیف: ۳۵٪
- قیمت نهایی: ۹۱۰٬۰۰۰ تومان
- تعداد: ۱
- کمیسیون کسب‌وکار: ۱۵٪
- کارمزد درگاه: ۱٪ (فرضی)
- مالیات (ارزش افزوده روی کمیسیون): ۱۰٪ (فرضی)

### مرحله ۱: پرداخت موفق مشتری

| # | tx_group | حساب | جهت | مبلغ | reference |
|---|---|---|---|---|---|
| 1 | G1 | `escrow` | debit | ۹۱۰٬۰۰۰ | order:ORD-123 |
| 2 | G1 | `gateway_fees` | debit | ۹٬۱۰۰ | payment:PAY-456 |
| 3 | G1 | `customer_payment` | credit | ۹۱۹٬۱۰۰ | payment:PAY-456 |

> پول مشتری (۹۱۰٬۰۰۰ + ۹٬۱۰۰ کارمزد) وارد escrow و gateway_fees شد.

### مرحله ۲: تأیید کد توسط کسب‌وکار (redeem)

محاسبه:
- کمیسیون = ۹۱۰٬۰۰۰ × ۱۵٪ = ۱۳۶٬۵۰۰
- مالیات روی کمیسیون = ۱۳۶٬۵۰۰ × ۱۰٪ = ۱۳٬۶۵۰
- سهم کسب‌وکار = ۹۱۰٬۰۰۰ − ۱۳۶٬۵۰۰ = ۷۷۳٬۵۰۰

| # | tx_group | حساب | جهت | مبلغ | reference |
|---|---|---|---|---|---|
| 4 | G2 | `escrow` | credit | ۹۱۰٬۰۰۰ | voucher:V-789 |
| 5 | G2 | `platform_revenue` | credit | ۱۳۶٬۵۰۰ | voucher:V-789 |
| 6 | G2 | `tax_collected` | credit | ۱۳٬۶۵۰ | voucher:V-789 |
| 7 | G2 | `business_payable:BIZ-1` | debit | ۷۷۳٬۵۰۰ | voucher:V-789 |

> escrow خالی شد. کمیسیون و مالیات ثبت شد. بدهی به کسب‌وکار ایجاد شد.

### مرحله ۳: تسویه با کسب‌وکار

| # | tx_group | حساب | جهت | مبلغ | reference |
|---|---|---|---|---|---|
| 8 | G3 | `business_payable:BIZ-1` | credit | ۷۷۳٬۵۰۰ | settlement:SET-101 |
| 9 | G3 | `bank_transfer` | debit | ۷۷۳٬۵۰۰ | settlement:SET-101 |

> بدهی تسویه شد.

### مثال بازگشت وجه (قبل از استفاده):

| # | tx_group | حساب | جهت | مبلغ | reference |
|---|---|---|---|---|---|
| 10 | G4 | `escrow` | credit | ۹۱۰٬۰۰۰ | refund:REF-202 |
| 11 | G4 | `customer_refund` | debit | ۹۱۰٬۰۰۰ | refund:REF-202 |

## ۴. بررسی تعادل

```sql
-- این کوئری باید همیشه ۰ برگرداند:
SELECT
    SUM(CASE WHEN direction = 'debit' THEN amount ELSE 0 END) -
    SUM(CASE WHEN direction = 'credit' THEN amount ELSE 0 END) AS balance
FROM ledger_entries;
```

## ۵. گزارش مغایرت‌گیری (Reconciliation)

مقایسه دوره‌ای:
1. مجموع `customer_payment` (credit) در ledger ↔ مجموع تراکنش‌های موفق درگاه
2. مجموع `business_payable` (debit - credit) ↔ مانده قابل تسویه
3. مانده `escrow` ↔ مجموع سفارش‌های paid منهای redeemed/refunded

ناهماهنگی → هشدار به ادمین مالی
