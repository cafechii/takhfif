import React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { offers, businesses, cities, categories, reviews, users } from "@/db/schema";
import { ensureSeeded } from "@/db/seed";
import { eq, desc, and } from "drizzle-orm";
import {
  MapPin,
  Phone,
  CalendarClock,
  CheckCircle2,
  Star,
  Store,
  ArrowRight,
  MessageSquareQuote,
} from "lucide-react";
import { formatJalali, toPersianDigits } from "@/lib/format";
import OfferPurchaseBox from "@/components/OfferPurchaseBox";

export const dynamic = "force-dynamic";

export default async function OfferDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  await ensureSeeded();
  const { slug } = await params;

  const [row] = await db
    .select({
      offer: offers,
      business: businesses,
      cityName: cities.name,
      categoryName: categories.name,
    })
    .from(offers)
    .innerJoin(businesses, eq(offers.businessId, businesses.id))
    .innerJoin(cities, eq(offers.cityId, cities.id))
    .innerJoin(categories, eq(offers.categoryId, categories.id))
    .where(eq(offers.slug, slug))
    .limit(1);

  if (!row) notFound();

  const offerReviews = await db
    .select({
      review: reviews,
      customerName: users.fullName,
    })
    .from(reviews)
    .innerJoin(users, eq(reviews.userId, users.id))
    .where(and(eq(reviews.offerId, row.offer.id), eq(reviews.status, "published")))
    .orderBy(desc(reviews.createdAt));

  const remainingCapacity = Math.max(
    0,
    row.offer.capacityTotal - row.offer.capacitySold - row.offer.capacityReserved
  );

  const termsList = row.offer.terms
    .split("•")
    .map((t) => t.trim())
    .filter(Boolean);

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 eyvan-glass-dark text-teal-100 hover:text-amber-300 rounded-xl px-4 py-2 text-xs font-bold transition"
        >
          <ArrowRight className="w-4 h-4" />
          <span>بازگشت به فهرست همه خدمات</span>
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Main Details Column */}
        <div className="lg:col-span-8 space-y-6">
          <div className="eyvan-glass rounded-3xl overflow-hidden">
            <div className="relative h-72 sm:h-96 w-full bg-slate-200">
              <img
                src={row.offer.imageUrl}
                alt={row.offer.title}
                className="h-full w-full object-cover"
              />
              <div className="absolute top-4 right-4 rounded-2xl bg-gradient-to-l from-rose-600 to-orange-600 text-white px-4 py-2 text-sm font-extrabold shadow-lg">
                {toPersianDigits(row.offer.discountPercent)}٪ تخفیف ویژه ایوان
              </div>
              <div className="absolute bottom-4 right-4 rounded-xl bg-slate-950/75 backdrop-blur-md text-white px-3.5 py-1.5 text-xs font-bold flex items-center gap-2">
                <MapPin className="w-4 h-4 text-amber-300" />
                <span>
                  {row.cityName} • {row.categoryName}
                </span>
              </div>
            </div>

            <div className="p-6 sm:p-8 space-y-6">
              <div>
                <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 leading-snug">
                  {row.offer.title}
                </h1>
                <p className="mt-3 text-sm text-slate-700 leading-relaxed">
                  {row.offer.description}
                </p>
              </div>

              {/* Terms & Expiration */}
              <div className="rounded-2xl bg-teal-950/5 border border-teal-900/15 p-5 space-y-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <h2 className="text-sm font-extrabold text-[#0B4F5F]">
                    شرایط و قوانین استفاده از کد تخفیف
                  </h2>
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-800 bg-amber-100 px-3 py-1 rounded-lg">
                    <CalendarClock className="w-4 h-4" />
                    مهلت مراجعه تا: {formatJalali(row.offer.voucherExpiresAt)}
                  </span>
                </div>
                <ul className="space-y-2">
                  {termsList.map((term, idx) => (
                    <li key={idx} className="flex items-start gap-2 text-xs sm:text-sm text-slate-700">
                      <CheckCircle2 className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
                      <span>{term}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Business Info Card */}
              <div className="rounded-2xl bg-white/80 border border-teal-900/15 p-5 space-y-2">
                <div className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
                  <Store className="w-5 h-5 text-teal-700" />
                  <span>درباره کسب‌وکار: {row.business.name}</span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {row.business.description}
                </p>
                <div className="pt-2 flex flex-wrap gap-4 text-xs text-slate-700 font-medium">
                  <span className="flex items-center gap-1.5">
                    <MapPin className="w-4 h-4 text-orange-600" />
                    {row.business.address}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <Phone className="w-4 h-4 text-teal-700" />
                    تلفن هماهنگی: {toPersianDigits(row.business.phone)}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Verified Reviews Section */}
          <div className="eyvan-glass rounded-3xl p-6 sm:p-8 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900 flex items-center gap-2">
                <MessageSquareQuote className="w-5 h-5 text-teal-700" />
                <span>نظرات خریداران تأییدشده ({toPersianDigits(offerReviews.length)})</span>
              </h2>
              <span className="text-[11px] text-slate-500">
                فقط مشتریانی که کد آن‌ها در محل مصرف شده قادر به ثبت نظر هستند
              </span>
            </div>

            {offerReviews.length === 0 ? (
              <p className="text-xs text-slate-600 bg-white/70 rounded-2xl p-4">
                هنوز نظری برای این خدمت ثبت نشده است. پس از خرید و استفاده از کد، اولین نظر را شما ثبت کنید!
              </p>
            ) : (
              <div className="space-y-3">
                {offerReviews.map((item) => (
                  <div
                    key={item.review.id}
                    className="rounded-2xl bg-white/85 border border-teal-900/15 p-4 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <div className="font-bold text-xs text-slate-900">
                        {item.customerName}{" "}
                        <span className="text-[10px] text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md mr-1">
                          خریدار تأییدشده
                        </span>
                      </div>
                      <div className="flex items-center gap-1 text-amber-500 text-xs font-bold">
                        <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
                        <span>{toPersianDigits(item.review.rating)} از ۵</span>
                      </div>
                    </div>
                    <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                      {item.review.comment}
                    </p>
                    {item.review.businessReply && (
                      <div className="mt-2 rounded-xl bg-teal-50/90 border-r-4 border-teal-600 p-3 text-xs text-teal-950">
                        <div className="font-bold mb-0.5">پاسخ مدیریت {row.business.name}:</div>
                        <div>{item.review.businessReply}</div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Sticky Purchase Box Column */}
        <div className="lg:col-span-4">
          <OfferPurchaseBox
            offerId={row.offer.id}
            originalPrice={row.offer.originalPrice}
            discountPercent={row.offer.discountPercent}
            finalPrice={row.offer.finalPrice}
            remainingCapacity={remainingCapacity}
            maxPerOrder={row.offer.maxPerOrder}
          />
        </div>
      </div>
    </div>
  );
}
