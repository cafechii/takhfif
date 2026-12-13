"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import {
  Search,
  MapPin,
  Star,
  Sparkles,
  ShieldCheck,
  QrCode,
  Wallet,
  ArrowLeft,
  Flame,
  SlidersHorizontal,
} from "lucide-react";
import { formatToman, toPersianDigits, formatJalali } from "@/lib/format";

export interface OfferItem {
  id: number;
  title: string;
  slug: string;
  description: string;
  imageUrl: string;
  originalPrice: number;
  discountPercent: number;
  finalPrice: number;
  capacityTotal: number;
  capacitySold: number;
  remainingCapacity: number;
  voucherExpiresAt: string;
  businessName: string;
  cityName: string;
  citySlug: string;
  categoryName: string;
  categorySlug: string;
  avgRating: number;
  reviewCount: number;
}

interface CityItem {
  id: number;
  name: string;
  slug: string;
}

interface CategoryItem {
  id: number;
  name: string;
  slug: string;
}

export default function MarketplaceClient({
  initialOffers,
  cities,
  categories,
}: {
  initialOffers: OfferItem[];
  cities: CityItem[];
  categories: CategoryItem[];
}) {
  const [query, setQuery] = useState("");
  const [selectedCity, setSelectedCity] = useState("all");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [sortBy, setSortBy] = useState<"popular" | "discount_desc" | "price_asc" | "price_desc">(
    "popular"
  );

  const filteredOffers = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = initialOffers.filter((item) => {
      if (selectedCity !== "all" && item.citySlug !== selectedCity) return false;
      if (selectedCategory !== "all" && item.categorySlug !== selectedCategory) return false;
      if (q) {
        const hay = `${item.title} ${item.businessName} ${item.description} ${item.cityName} ${item.categoryName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === "discount_desc") return b.discountPercent - a.discountPercent;
      if (sortBy === "price_asc") return a.finalPrice - b.finalPrice;
      if (sortBy === "price_desc") return b.finalPrice - a.finalPrice;
      return b.capacitySold - a.capacitySold;
    });
  }, [initialOffers, query, selectedCity, selectedCategory, sortBy]);

  return (
    <div className="space-y-8">
      {/* Hero Section framed over the Persian Turquoise Garden Arch */}
      <section className="eyvan-glass-dark rounded-3xl p-6 sm:p-10 text-white relative overflow-hidden">
        <div className="absolute -left-16 -top-16 h-56 w-56 rounded-full bg-teal-400/15 blur-3xl pointer-events-none" />
        <div className="absolute -right-16 -bottom-16 h-56 w-56 rounded-full bg-amber-500/15 blur-3xl pointer-events-none" />

        <div className="relative z-10 max-w-3xl">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/20 border border-amber-300/40 px-3.5 py-1 text-xs font-bold text-amber-200">
            <Sparkles className="w-3.5 h-3.5" />
            قرارداد مستقیم با برترین کسب‌وکارهای محلی ایران
          </span>
          <h1 className="mt-4 text-2xl sm:text-4xl lg:text-[40px] font-extrabold leading-snug tracking-tight text-white">
            خدمات برگزیده شهر را با{" "}
            <span className="text-amber-300">تخفیف واقعی آنلاین</span> بخرید و بی‌دغدغه استفاده کنید
          </h1>
          <p className="mt-3 text-sm sm:text-base text-teal-100/95 leading-relaxed">
            استخر، سالن ماساژ، زیبایی، رستوران و ورزش؛ مبلغ با تخفیف را از قبل در سایت پرداخت کنید،{" "}
            <strong className="text-white">کد یک‌بارمصرف</strong> بگیرید و در محل کسب‌وکار بدون هیچ بحث و مشکل مالی از خدمت لذت ببرید.
          </p>
        </div>

        {/* 4-Step Trust Flow */}
        <div className="relative z-10 mt-7 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            {
              step: "۱",
              title: "انتخاب خدمت و تخفیف",
              desc: "مقایسه شفاف قیمت اصلی، درصد تخفیف و ظرفیت باقی‌مانده",
              icon: Search,
            },
            {
              step: "۲",
              title: "پرداخت امن آنلاین",
              desc: "ثبت قطعی قیمت و درصد تخفیف در سفارش (Snapshot)",
              icon: ShieldCheck,
            },
            {
              step: "۳",
              title: "دریافت کد یک‌بارمصرف",
              desc: "صدور فوری کد یکتای ضدتقلب + امکان لغو قبل از مصرف",
              icon: QrCode,
            },
            {
              step: "۴",
              title: "تأیید کد و تسویه شفاف",
              desc: "ارائه خدمت توسط کسب‌وکار و تسویه شبا پس از کسر کمیسیون",
              icon: Wallet,
            },
          ].map((s) => {
            const Icon = s.icon;
            return (
              <div
                key={s.step}
                className="rounded-2xl bg-white/10 border border-white/15 p-3.5 flex items-start gap-3"
              >
                <div className="h-9 w-9 rounded-xl bg-teal-400/20 border border-teal-300/30 flex items-center justify-center shrink-0 text-amber-300 font-extrabold text-sm">
                  <Icon className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs font-bold text-white">
                    گام {s.step}: {s.title}
                  </div>
                  <div className="mt-0.5 text-[11px] text-teal-100/80 leading-relaxed">
                    {s.desc}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Search, City, Category & Sort Bar */}
      <section className="eyvan-glass rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
          {/* Search Input */}
          <div className="lg:col-span-6 relative">
            <Search className="w-5 h-5 text-teal-700 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="جستجوی خدمت یا کسب‌وکار (مثلاً: استخر، ماساژ، فیشیال، باغ نارنج...)"
              className="w-full rounded-2xl border border-teal-900/20 bg-white pr-11 pl-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none shadow-sm"
            />
          </div>

          {/* City Selector */}
          <div className="lg:col-span-3 relative">
            <MapPin className="w-4 h-4 text-teal-700 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <select
              value={selectedCity}
              onChange={(e) => setSelectedCity(e.target.value)}
              className="w-full rounded-2xl border border-teal-900/20 bg-white pr-10 pl-4 py-3 text-sm font-semibold text-slate-800 focus:border-teal-700 focus:outline-none shadow-sm"
            >
              <option value="all">همه شهرها</option>
              {cities.map((c) => (
                <option key={c.id} value={c.slug}>
                  شهر {c.name}
                </option>
              ))}
            </select>
          </div>

          {/* Sort Selector */}
          <div className="lg:col-span-3 relative">
            <SlidersHorizontal className="w-4 h-4 text-teal-700 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <select
              value={sortBy}
              onChange={(e) =>
                setSortBy(e.target.value as "popular" | "discount_desc" | "price_asc" | "price_desc")
              }
              className="w-full rounded-2xl border border-teal-900/20 bg-white pr-10 pl-4 py-3 text-sm font-semibold text-slate-800 focus:border-teal-700 focus:outline-none shadow-sm"
            >
              <option value="popular">مرتب‌سازی: پرفروش‌ترین</option>
              <option value="discount_desc">بیشترین درصد تخفیف</option>
              <option value="price_asc">ارزان‌ترین قیمت نهایی</option>
              <option value="price_desc">لوکس‌ترین خدمات</option>
            </select>
          </div>
        </div>

        {/* Category Pills */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setSelectedCategory("all")}
            className={`shrink-0 rounded-xl px-4 py-2 text-xs sm:text-sm font-bold transition ${
              selectedCategory === "all"
                ? "bg-[#0E6478] text-white shadow-md"
                : "bg-white/90 text-slate-700 border border-teal-900/15 hover:bg-teal-50"
            }`}
          >
            همه دسته‌بندی‌ها ({toPersianDigits(initialOffers.length)})
          </button>
          {categories.map((cat) => {
            const active = selectedCategory === cat.slug;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.slug)}
                className={`shrink-0 rounded-xl px-4 py-2 text-xs sm:text-sm font-bold transition ${
                  active
                    ? "bg-[#0E6478] text-white shadow-md"
                    : "bg-white/90 text-slate-700 border border-teal-900/15 hover:bg-teal-50"
                }`}
              >
                {cat.name}
              </button>
            );
          })}
        </div>
      </section>

      {/* Offers Grid */}
      <section>
        <div className="mb-4 flex items-center justify-between px-1">
          <div className="eyvan-glass-dark rounded-xl px-4 py-2 text-white text-sm font-bold flex items-center gap-2">
            <Flame className="w-4 h-4 text-amber-400" />
            <span>
              آفرهای فعال آماده خرید ({toPersianDigits(filteredOffers.length)} خدمت)
            </span>
          </div>
        </div>

        {filteredOffers.length === 0 ? (
          <div className="eyvan-glass rounded-3xl p-12 text-center">
            <p className="text-lg font-bold text-slate-800">
              خدمتی با این فیلترها پیدا نشد.
            </p>
            <p className="mt-1 text-sm text-slate-600">
              فیلتر شهر یا دسته‌بندی را تغییر دهید تا همه آفرهای فعال نمایش داده شوند.
            </p>
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setSelectedCity("all");
                setSelectedCategory("all");
              }}
              className="mt-4 rounded-xl bg-[#0E6478] text-white px-5 py-2.5 text-sm font-bold"
            >
              نمایش همه خدمات
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredOffers.map((offer) => {
              const soldRatio = Math.min(
                100,
                Math.round((offer.capacitySold / Math.max(1, offer.capacityTotal)) * 100)
              );

              return (
                <article
                  key={offer.id}
                  className="eyvan-glass rounded-3xl overflow-hidden flex flex-col justify-between group hover:-translate-y-1 transition duration-200"
                >
                  <div>
                    {/* Image Header */}
                    <div className="relative h-52 w-full overflow-hidden bg-slate-200">
                      <img
                        src={offer.imageUrl}
                        alt={offer.title}
                        className="h-full w-full object-cover group-hover:scale-105 transition duration-500"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-slate-950/65 via-transparent to-transparent" />

                      {/* Discount Ribbon */}
                      <div className="absolute top-3 right-3 rounded-2xl bg-gradient-to-l from-rose-600 to-orange-600 text-white px-3.5 py-1.5 text-sm font-extrabold shadow-lg">
                        {toPersianDigits(offer.discountPercent)}٪ تخفیف
                      </div>

                      {/* City + Category Tag */}
                      <div className="absolute top-3 left-3 rounded-xl bg-slate-950/70 backdrop-blur-md text-teal-200 px-2.5 py-1 text-xs font-semibold flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-amber-300" />
                        <span>{offer.cityName}</span>
                      </div>

                      {/* Business Name & Rating on bottom of image */}
                      <div className="absolute bottom-3 inset-x-3 flex items-center justify-between text-white text-xs">
                        <span className="font-bold truncate bg-black/40 backdrop-blur-sm px-2.5 py-1 rounded-lg">
                          {offer.businessName}
                        </span>
                        <span className="flex items-center gap-1 bg-black/50 backdrop-blur-sm px-2 py-1 rounded-lg font-bold text-amber-300">
                          <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                          {toPersianDigits(offer.avgRating)}
                        </span>
                      </div>
                    </div>

                    {/* Card Body */}
                    <div className="p-5">
                      <div className="text-[11px] font-bold text-teal-800 mb-1">
                        {offer.categoryName} • اعتبار تا {formatJalali(offer.voucherExpiresAt)}
                      </div>
                      <h2 className="text-base font-extrabold text-slate-900 leading-snug line-clamp-2 min-h-[44px]">
                        {offer.title}
                      </h2>
                      <p className="mt-2 text-xs text-slate-600 line-clamp-2 leading-relaxed">
                        {offer.description}
                      </p>

                      {/* Capacity Bar */}
                      <div className="mt-4">
                        <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600 mb-1">
                          <span>
                            خریداری‌شده: {toPersianDigits(offer.capacitySold)} نفر
                          </span>
                          <span className="text-teal-800 font-bold">
                            ظرفیت باقی‌مانده: {toPersianDigits(offer.remainingCapacity)}
                          </span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-teal-950/10 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-l from-teal-600 to-amber-500"
                            style={{ width: `${Math.max(12, soldRatio)}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Price & CTA Footer */}
                  <div className="px-5 pb-5 pt-3 border-t border-teal-900/10 flex items-center justify-between gap-3">
                    <div>
                      <div className="text-xs text-slate-400 line-through">
                        {formatToman(offer.originalPrice)}
                      </div>
                      <div className="text-lg font-extrabold text-[#0B4F5F]">
                        {formatToman(offer.finalPrice)}
                      </div>
                    </div>

                    <Link
                      href={`/offers/${offer.slug}`}
                      className="inline-flex items-center gap-1.5 rounded-2xl bg-gradient-to-l from-orange-600 to-rose-700 hover:from-orange-500 hover:to-rose-600 text-white px-4 py-2.5 text-xs sm:text-sm font-bold shadow-md transition"
                    >
                      <span>خرید آنلاین</span>
                      <ArrowLeft className="w-4 h-4" />
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
