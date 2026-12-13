# معماری سیستم

## ۱. نمای کلی

```mermaid
flowchart TB
    subgraph Client["مرورگر (غیرقابل اعتماد)"]
        C1[مشتری]
        C2[کسب‌وکار]
        C3[ادمین]
    end

    subgraph Server["سرور Next.js"]
        subgraph SSR["رندر سمت سرور"]
            P1[صفحات عمومی SSG/ISR]
            P2[صفحات خصوصی SSR]
        end
        subgraph API["Route Handlers"]
            A1[Auth API]
            A2[Orders API]
            A3[Payments API]
            A4[Business API]
            A5[Admin API]
            A6[Search API]
        end
        subgraph Core["منطق مرکزی"]
            L1[Ledger Service]
            L2[Capacity Service]
            L3[Voucher Service]
            L4[Settlement Service]
            L5[Commission Calculator]
        end
        subgraph Infra["زیرساخت"]
            M1[Auth Middleware]
            M2[Rate Limiter]
            M3[Validation - Zod]
            M4[File Storage]
        end
    end

    subgraph DB["PostgreSQL"]
        D1[(جدول‌های اصلی)]
        D2[(ledger_entries)]
        D3[(audit_logs)]
        D4[(offer_slots)]
    end

    subgraph Jobs["pg-boss Workers"]
        J1[expire-reservations]
        J2[expire-vouchers]
        J3[reconcile-payments]
        J4[send-sms]
        J5[settlement-generator]
    end

    subgraph External["سرویس‌های بیرونی"]
        E1[درگاه پرداخت]
        E2[سرویس پیامک]
        E3[سرویس تایل نقشه]
    end

    C1 & C2 & C3 -->|HTTPS| SSR & API
    API --> Core
    Core --> DB
    API --> Jobs
    Jobs --> DB
    A3 <-->|verify/refund| E1
    J4 --> E2
    P1 -.->|فاز ۲| E3
```

## ۲. لایه‌بندی

```
┌─────────────────────────────────────────┐
│  Presentation (React/Next.js Pages)     │
├─────────────────────────────────────────┤
│  API Layer (Route Handlers + Middleware) │
│  - Auth, Rate Limit, Validation         │
├─────────────────────────────────────────┤
│  Service Layer (Business Logic)         │
│  - OrderService, LedgerService,         │
│    CapacityService, VoucherService,     │
│    SettlementService, DisputeService    │
├─────────────────────────────────────────┤
│  Data Access (Drizzle ORM)              │
│  - Repositories, Transactions          │
├─────────────────────────────────────────┤
│  Infrastructure                         │
│  - PaymentGateway, SmsProvider,         │
│    FileStorage, pg-boss                 │
└─────────────────────────────────────────┘
```

## ۳. اصول معماری

1. **قیمت و کمیسیون فقط در Service Layer محاسبه می‌شوند** — کلاینت فقط `offerId` و `quantity` می‌فرستد
2. **دفتر کل append-only** — هیچ UPDATE/DELETE روی `ledger_entries`
3. **تراکنش‌های اتمیک** — رزرو ظرفیت + ساخت سفارش + ثبت ledger در یک transaction
4. **Idempotency** — هر عملیات مالی با کلید یکتا، تکرار بی‌اثر
5. **Fail-safe** — اگر job نرسید، بررسی زمان‌محور (مثلاً `expires_at` هنگام redeem چک می‌شود)
6. **Separation of Concerns** — هر سرویس فقط مسئول یک حوزه

## ۴. ساختار پوشه‌ای پیشنهادی (Next.js)

```
src/
├── app/                          # Next.js App Router
│   ├── (public)/                 # صفحات عمومی (SSG/ISR)
│   │   ├── page.tsx              # صفحه اصلی
│   │   ├── search/page.tsx       # جستجو
│   │   ├── offers/[slug]/page.tsx
│   │   ├── businesses/[slug]/page.tsx
│   │   └── c/[city]/[category]/page.tsx
│   ├── (auth)/                   # ورود
│   │   └── login/page.tsx
│   ├── account/                  # پنل مشتری
│   ├── business/                 # پنل کسب‌وکار
│   ├── admin/                    # پنل ادمین
│   └── api/                      # Route Handlers
│       ├── auth/
│       ├── orders/
│       ├── payments/
│       ├── business/
│       ├── admin/
│       └── health/
├── services/                     # منطق کسب‌وکار
│   ├── order.service.ts
│   ├── ledger.service.ts
│   ├── capacity.service.ts
│   ├── voucher.service.ts
│   ├── settlement.service.ts
│   ├── dispute.service.ts
│   └── commission.service.ts
├── db/
│   ├── schema.ts
│   ├── index.ts
│   ├── seed.ts
│   └── migrations/
├── lib/
│   ├── auth.ts
│   ├── payment-gateway.ts
│   ├── sms-provider.ts
│   ├── file-storage.ts
│   └── format.ts
├── components/                   # کامپوننت‌های UI مشترک
│   ├── design-system/
│   ├── offer-card.tsx
│   ├── search-bar.tsx
│   └── ...
├── styles/
│   ├── tokens.css                # Design System tokens
│   └── globals.css
└── types/
    └── index.ts
```
