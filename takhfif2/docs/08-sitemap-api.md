# نقشه سایت و API

## تغییرات نسبت به نسخه قبلی

نسخه قبلی (`takhfif/docs/sitemap.md` و `api-outline.md`) کامل و معتبر است. تغییرات:

### صفحات اضافه‌شده:

| مسیر | توضیح |
|---|---|
| `/account/favorites` | علاقه‌مندی‌های مشتری |
| `/account/disputes` | اختلاف‌های من |
| `/business/disputes` | اختلاف‌های کسب‌وکار |
| `/admin/disputes` | مدیریت اختلاف‌ها |

### APIهای اضافه‌شده:

| متد | مسیر | توضیح | نقش |
|---|---|---|---|
| GET/POST/DELETE | `/api/favorites` | مدیریت علاقه‌مندی‌ها | مشتری |
| POST | `/api/disputes` | ثبت اختلاف | مشتری، کسب‌وکار |
| GET | `/api/disputes` | اختلاف‌های من | مشتری، کسب‌وکار |
| POST | `/api/disputes/[id]/messages` | ارسال پیام در اختلاف | مشتری، کسب‌وکار، ادمین |
| GET | `/api/admin/disputes` | فهرست اختلاف‌ها | ادمین |
| POST | `/api/admin/disputes/[id]/resolve` | تصمیم اختلاف | ادمین |
| GET | `/api/offers/[slug]/slots` | slotهای خالی آفر | همه |
| POST | `/api/reservations` | رزرو slot | مشتری |
| PATCH | `/api/reservations/[id]` | تغییر/لغو رزرو | مشتری |
| GET | `/api/admin/settings` | خواندن تنظیمات | ادمین |
| PATCH | `/api/admin/settings` | تغییر تنظیمات | ادمین |
| GET | `/api/search/suggest` | پیشنهاد حین تایپ | همه |
| GET | `/api/admin/reports/reconciliation` | گزارش مغایرت‌گیری | ادمین مالی |

> بقیه APIها مطابق `takhfif/docs/api-outline.md` بدون تغییر.
