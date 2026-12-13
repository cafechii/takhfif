# فهرست APIها

- پیشوند همه مسیرها: `/api`
- قالب پاسخ: JSON با `{ data }` یا `{ error: { code, message } }`
- همه ورودی‌ها با schema (مثلاً Zod) اعتبارسنجی می‌شوند.
- نقش‌ها: **همه** (بدون ورود) | **مشتری** | **کسب‌وکار** | **ادمین**
- فهرست‌ها صفحه‌بندی دارند (`?page=&pageSize=`).
- اندپوینت‌های تغییردهنده (`POST/PATCH/DELETE`) محافظت CSRF دارند (به‌جز callback درگاه که با امضا/verify محافظت می‌شود).

---

## ۱. احراز هویت

| متد | مسیر | توضیح | نقش مجاز |
|---|---|---|---|
| POST | `/api/auth/otp/request` | درخواست ارسال OTP به موبایل (rate limit بر اساس موبایل و IP) | همه |
| POST | `/api/auth/otp/verify` | تأیید OTP، ساخت حساب در صورت نبودن و ایجاد سشن | همه |
| POST | `/api/auth/logout` | خروج و ابطال سشن | مشتری، کسب‌وکار، ادمین |
| GET | `/api/auth/me` | اطلاعات کاربر جاری و نقش | مشتری، کسب‌وکار، ادمین |
| PATCH | `/api/me` | ویرایش پروفایل شخصی | مشتری، کسب‌وکار |
| POST | `/api/admin/auth/login` | ورود ادمین با رمز | همه (محدود) |
| POST | `/api/admin/auth/2fa/verify` | تأیید دو مرحله‌ای ادمین | همه (پس از مرحله قبل) |

---

## ۲. جستجو و محتوای عمومی

| متد | مسیر | توضیح | نقش مجاز |
|---|---|---|---|
| GET | `/api/offers` | جستجو و فهرست آفرها: `q, city, category, minPrice, maxPrice, sort, page` | همه |
| GET | `/api/offers/[slug]` | جزئیات آفر و ظرفیت باقی‌مانده | همه |
| GET | `/api/businesses/[slug]` | پروفایل عمومی کسب‌وکار | همه |
| GET | `/api/businesses/[slug]/offers` | آفرهای فعال یک کسب‌وکار | همه |
| GET | `/api/offers/[slug]/reviews` | نظرات منتشرشده یک آفر | همه |
| GET | `/api/categories` | فهرست دسته‌ها | همه |
| GET | `/api/cities` | فهرست شهرها | همه |
| GET | `/api/search/suggest` | پیشنهاد خودکار هنگام تایپ | همه |

---

## ۳. سفارش

| متد | مسیر | توضیح | نقش مجاز |
|---|---|---|---|
| POST | `/api/orders` | ساخت سفارش: فقط `offerId` و `quantity`؛ رزرو ظرفیت و snapshot قیمت. برگشت `orderNumber` | مشتری |
| GET | `/api/orders` | فهرست سفارش‌های من | مشتری |
| GET | `/api/orders/[orderNumber]` | جزئیات سفارش من | مشتری (مالک) |
| POST | `/api/orders/[orderNumber]/cancel` | لغو سفارش در انتظار پرداخت | مشتری (مالک) |
| GET | `/api/vouchers` | کدهای من (فعال، استفاده‌شده، منقضی) | مشتری |
| GET | `/api/vouchers/[id]` | جزئیات یک کد من | مشتری (مالک) |
| POST | `/api/orders/[orderNumber]/refund-request` | درخواست لغو و بازگشت وجه سفارش پرداخت‌شده | مشتری (مالک) |
| GET | `/api/refunds` | وضعیت درخواست‌های بازگشت وجه من | مشتری |
| POST | `/api/vouchers/[id]/review` | ثبت نظر و امتیاز برای کد استفاده‌شده | مشتری (مالک) |

---

## ۴. پرداخت

| متد | مسیر | توضیح | نقش مجاز |
|---|---|---|---|
| POST | `/api/payments/start` | شروع پرداخت برای یک سفارش `pending_payment`؛ ساخت تراکنش با `idempotency_key` و برگشت آدرس درگاه | مشتری (مالک سفارش) |
| GET/POST | `/api/payments/callback/[gateway]` | بازگشت از درگاه؛ فقط `gateway_ref` را از ورودی می‌خواند و **همیشه verify سمت سرور** انجام می‌دهد | همه (بدون اعتماد به ورودی) |
| POST | `/api/payments/webhook/[gateway]` | وب‌هوک درگاه (اگر پشتیبانی کند)؛ بررسی امضا و IP | درگاه |
| GET | `/api/payments/status/[orderNumber]` | وضعیت پرداخت برای polling صفحه نتیجه (در صورت نیاز استعلام از درگاه) | مشتری (مالک) |
| (داخلی) | job `reconcile-pending-payments` | استعلام تراکنش‌های معلق و قطع‌شده؛ نه API عمومی | سیستم |
| (داخلی) | job `expire-reservations` | آزادسازی رزرو سفارش‌های پرداخت‌نشده | سیستم |

> همه ارتباط با درگاه از طریق رابط `PaymentGateway` با متدهای `initiate()`, `verify()`, `refund()`, `inquiry()` انجام می‌شود. درگاه مشخص بعداً انتخاب می‌شود.

---

## ۵. پنل کسب‌وکار

| متد | مسیر | توضیح | نقش مجاز |
|---|---|---|---|
| POST | `/api/business/register` | ثبت‌نام کسب‌وکار و اطلاعات پایه | کاربر واردشده |
| POST | `/api/business/documents` | آپلود مدرک (multipart، با اعتبارسنجی نوع و حجم) | کسب‌وکار |
| GET | `/api/business/documents` | فهرست مدارک خودم | کسب‌وکار |
| GET | `/api/business/profile` | پروفایل کسب‌وکار من | کسب‌وکار |
| PATCH | `/api/business/profile` | ویرایش پروفایل و شبا | کسب‌وکار |
| GET | `/api/business/dashboard` | خلاصه آمار فروش و کدهای امروز | کسب‌وکار تأییدشده |
| GET | `/api/business/offers` | فهرست آفرهای من | کسب‌وکار تأییدشده |
| POST | `/api/business/offers` | ساخت آفر | کسب‌وکار تأییدشده |
| GET | `/api/business/offers/[id]` | جزئیات آفر من | کسب‌وکار (مالک) |
| PATCH | `/api/business/offers/[id]` | ویرایش آفر با محدودیت پس از فروش | کسب‌وکار (مالک) |
| POST | `/api/business/offers/[id]/pause` | توقف یا ادامه فروش آفر | کسب‌وکار (مالک) |
| POST | `/api/business/offers/[id]/images` | آپلود تصویر آفر | کسب‌وکار (مالک) |
| POST | `/api/business/vouchers/lookup` | بررسی کد و نمایش جزئیات (بدون تغییر وضعیت) | کسب‌وکار تأییدشده |
| POST | `/api/business/vouchers/redeem` | تأیید کد با تغییر اتمیک وضعیت به `redeemed` | کسب‌وکار تأییدشده |
| GET | `/api/business/redemptions` | تاریخچه کدهای تأییدشده | کسب‌وکار |
| GET | `/api/business/sales` | فروش‌های آفرهای من | کسب‌وکار |
| GET | `/api/business/settlements` | فهرست تسویه‌های من | کسب‌وکار |
| GET | `/api/business/settlements/[id]` | جزئیات یک تسویه من | کسب‌وکار (مالک) |
| GET | `/api/business/reviews` | نظرات درباره من | کسب‌وکار |
| POST | `/api/business/reviews/[id]/reply` | پاسخ به نظر | کسب‌وکار (مالک) |

---

## ۶. ادمین

| متد | مسیر | توضیح | نقش مجاز |
|---|---|---|---|
| GET | `/api/admin/dashboard` | آمار کلی | ادمین |
| GET | `/api/admin/businesses` | فهرست کسب‌وکارها با فیلتر وضعیت | ادمین |
| GET | `/api/admin/businesses/[id]` | جزئیات و مدارک | ادمین |
| GET | `/api/admin/businesses/[id]/documents/[docId]` | دریافت مدرک با لینک موقت | ادمین |
| POST | `/api/admin/businesses/[id]/approve` | تأیید کسب‌وکار و تعیین کمیسیون | ادمین |
| POST | `/api/admin/businesses/[id]/reject` | رد کسب‌وکار با دلیل | ادمین |
| POST | `/api/admin/businesses/[id]/suspend` | تعلیق | ادمین |
| POST | `/api/admin/businesses/[id]/unsuspend` | رفع تعلیق | ادمین |
| PATCH | `/api/admin/businesses/[id]/commission` | تغییر کمیسیون اختصاصی (فقط برای فروش‌های آینده) | ادمین |
| GET | `/api/admin/offers` | همه آفرها | ادمین |
| POST | `/api/admin/offers/[id]/disable` | غیرفعال‌سازی آفر | ادمین |
| GET | `/api/admin/orders` | جستجو و فیلتر سفارش‌ها | ادمین |
| GET | `/api/admin/orders/[id]` | جزئیات سفارش | ادمین |
| GET | `/api/admin/payments` | تراکنش‌ها و موارد مشکوک | ادمین |
| POST | `/api/admin/payments/[id]/reconcile` | استعلام و بررسی دستی تراکنش | ادمین |
| GET | `/api/admin/vouchers` | جستجوی کد | ادمین |
| POST | `/api/admin/vouchers/[id]/cancel` | ابطال دستی کد با ثبت دلیل | ادمین |
| GET | `/api/admin/refunds` | فهرست درخواست‌های بازگشت وجه | ادمین |
| POST | `/api/admin/refunds/[id]/approve` | تأیید و اجرای بازگشت وجه | ادمین |
| POST | `/api/admin/refunds/[id]/reject` | رد با دلیل | ادمین |
| GET | `/api/admin/settlements` | فهرست تسویه‌ها و مبالغ قابل تسویه | ادمین |
| POST | `/api/admin/settlements/generate` | ایجاد تسویه‌ها برای بازه مشخص | ادمین |
| POST | `/api/admin/settlements/[id]/mark-paid` | ثبت پرداخت و شماره پیگیری | ادمین |
| GET | `/api/admin/users` | فهرست کاربران | ادمین |
| POST | `/api/admin/users/[id]/block` | مسدودسازی یا رفع مسدودیت | ادمین |
| GET/POST/PATCH | `/api/admin/categories` | مدیریت دسته‌بندی | ادمین |
| GET/POST/PATCH | `/api/admin/cities` | مدیریت شهرها | ادمین |
| GET | `/api/admin/reviews` | نظرات گزارش‌شده | ادمین |
| POST | `/api/admin/reviews/[id]/hide` | مخفی کردن نظر | ادمین |
| GET/PATCH | `/api/admin/settings` | تنظیمات سیستم | ادمین |
| GET | `/api/admin/audit-logs` | لاگ عملیات (فقط خواندنی) | ادمین |

---

## ۷. سلامت سیستم

| متد | مسیر | توضیح | نقش مجاز |
|---|---|---|---|
| GET | `/api/health` | بررسی سلامت اپ و اتصال دیتابیس (بدون افشای جزئیات) | همه |

---

## ۸. کدهای خطای پیشنهادی

| کد HTTP | کاربرد |
|---|---|
| 400 | ورودی نامعتبر |
| 401 | ورود نکرده |
| 403 | نقش اجازه ندارد |
| 404 | یافت نشد یا متعلق به دیگری |
| 409 | تعارض وضعیت (ظرفیت تمام شده، کد قبلاً استفاده شده، درخواست تکراری) |
| 410 | منقضی‌شده |
| 422 | قانون کسب‌وکاری نقض شده (مثلاً لغو خارج از مهلت) |
| 429 | محدودیت تعداد درخواست |
| 502/504 | خطای درگاه یا سرویس بیرونی |
