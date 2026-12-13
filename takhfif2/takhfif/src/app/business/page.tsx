"use client";

import React, { useEffect, useState, useCallback } from "react";
import {
  Store,
  QrCode,
  CheckCircle2,
  AlertCircle,
  PlusCircle,
  Wallet,
  MessageSquare,
  PauseCircle,
  PlayCircle,
  Building2,
} from "lucide-react";
import {
  formatToman,
  formatJalali,
  formatJalaliDateTime,
  toPersianDigits,
} from "@/lib/format";

interface BizVoucher {
  id: number;
  code: string;
  status: string;
  expiresAt: string;
  redeemedAt: string | null;
  offerTitle: string;
  orderNumber: string;
  customerName: string;
  unitGross: number;
  commissionPercent: number;
  unitComm: number;
  unitNet: number;
  isSettled: boolean;
}

interface BizOffer {
  id: number;
  title: string;
  originalPrice: number;
  discountPercent: number;
  finalPrice: number;
  capacityTotal: number;
  capacitySold: number;
  status: string;
  voucherExpiresAt: string;
}

interface BizSettlement {
  id: number;
  grossAmount: number;
  commissionAmount: number;
  netAmount: number;
  vouchersCount: number;
  status: string;
  bankReference: string | null;
  paidAt: string | null;
  createdAt: string;
}

interface BizReview {
  id: number;
  rating: number;
  comment: string;
  businessReply: string | null;
  customerName: string;
  offerTitle: string;
}

interface LookupResult {
  ok: boolean;
  codeState: string;
  message?: string;
  error?: string;
  voucher?: {
    id: number;
    code: string;
    status: string;
    offerTitle: string;
    customerName: string;
    customerMobileMasked: string;
    unitPrice: number;
    commissionPercent: number;
    businessNetShare: number;
    expiresAt: string;
    redeemedAt: string | null;
  };
}

export default function BusinessPanelPage() {
  const [tab, setTab] = useState<"redeem" | "offers" | "finance" | "register">("redeem");
  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);

  const [business, setBusiness] = useState<{
    id: number;
    name: string;
    status: string;
    iban: string;
    commissionPercent: number;
    address: string;
  } | null>(null);
  const [stats, setStats] = useState({
    offersCount: 0,
    activeVouchersCount: 0,
    redeemedVouchersCount: 0,
    unsettledNetAmount: 0,
    totalNetEarned: 0,
  });
  const [offers, setOffers] = useState<BizOffer[]>([]);
  const [vouchers, setVouchers] = useState<BizVoucher[]>([]);
  const [settlements, setSettlements] = useState<BizSettlement[]>([]);
  const [reviews, setReviews] = useState<BizReview[]>([]);
  const [cities, setCities] = useState<{ id: number; name: string }[]>([]);
  const [categories, setCategories] = useState<{ id: number; name: string }[]>([]);

  // Redeem box state
  const [codeInput, setCodeInput] = useState("");
  const [lookupRes, setLookupRes] = useState<LookupResult | null>(null);
  const [redeemLoading, setRedeemLoading] = useState(false);

  // Create Offer form
  const [offerTitle, setOfferTitle] = useState("");
  const [offerOrigPrice, setOfferOrigPrice] = useState("900000");
  const [offerDiscount, setOfferDiscount] = useState("35");
  const [offerCap, setOfferCap] = useState("30");
  const [offerImg, setOfferImg] = useState("/images/offer-pool.jpg");
  const [offerDesc, setOfferDesc] = useState("");
  const [offerMsg, setOfferMsg] = useState("");

  // Register new Business form
  const [regName, setRegName] = useState("");
  const [regCityId, setRegCityId] = useState(1);
  const [regCatId, setRegCatId] = useState(1);
  const [regAddress, setRegAddress] = useState("");
  const [regIban, setRegIban] = useState("IR640560084180005544332211");
  const [regLicense, setRegLicense] = useState("SENF-1404-90211");
  const [regMsg, setRegMsg] = useState("");

  // Review reply state
  const [replyTextMap, setReplyTextMap] = useState<Record<number, string>>({});

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/business/dashboard", { cache: "no-store" });
      const data = await res.json();
      setCities(data.cities || []);
      setCategories(data.categories || []);
      if (res.status === 403) {
        setForbidden(true);
      } else if (res.ok) {
        setForbidden(false);
        setBusiness(data.business);
        if (data.stats) setStats(data.stats);
        setOffers(data.offers || []);
        setVouchers(data.vouchers || []);
        setSettlements(data.settlements || []);
        setReviews(data.reviews || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const sp = new URLSearchParams(window.location.search);
      const passedCode = sp.get("code");
      if (passedCode) {
        setCodeInput(passedCode);
      }
    }
    loadDashboard();
    const onAuth = () => loadDashboard();
    window.addEventListener("eyvan-auth-changed", onAuth);
    return () => window.removeEventListener("eyvan-auth-changed", onAuth);
  }, [loadDashboard]);

  async function quickSwitchBusiness() {
    await fetch("/api/auth/demo-switch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role: "business_owner" }),
    });
    window.dispatchEvent(new Event("eyvan-auth-changed"));
    loadDashboard();
  }

  async function handleCodeCheck(mode: "lookup" | "redeem", overrideCode?: string) {
    const targetCode = (overrideCode ?? codeInput).trim();
    if (!targetCode) return;
    setRedeemLoading(true);
    try {
      const res = await fetch("/api/business/redeem", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: targetCode, mode }),
      });
      const data = await res.json();
      setLookupRes({
        ok: Boolean(data.ok),
        codeState: data.codeState || "error",
        message: data.message,
        error: data.error,
        voucher: data.voucher,
      });
      if (mode === "redeem" && res.ok) {
        await loadDashboard();
      }
    } finally {
      setRedeemLoading(false);
    }
  }

  async function handleCreateOffer(e: React.FormEvent) {
    e.preventDefault();
    setOfferMsg("");
    const res = await fetch("/api/business/dashboard", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "create_offer",
        title: offerTitle,
        originalPrice: Number(offerOrigPrice),
        discountPercent: Number(offerDiscount),
        capacityTotal: Number(offerCap),
        imageUrl: offerImg,
        description: offerDesc,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setOfferMsg(data.error || "خطا در انتشار آفر");
    } else {
      setOfferMsg("آفر جدید با موفقیت منتشر شد و هم‌اکنون در صفحه اصلی قابل خرید است!");
      setOfferTitle("");
      setOfferDesc("");
      await loadDashboard();
    }
  }

  async function toggleOfferStatus(offerId: number, currentStatus: string) {
    const nextStatus = currentStatus === "active" ? "paused" : "active";
    await fetch("/api/business/dashboard", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ offerId, status: nextStatus }),
    });
    await loadDashboard();
  }

  async function handleReplyReview(reviewId: number) {
    const reply = (replyTextMap[reviewId] || "").trim();
    if (!reply) return;
    await fetch("/api/business/dashboard", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "reply_review", reviewId, reply }),
    });
    await loadDashboard();
  }

  async function handleRegisterBusiness(e: React.FormEvent) {
    e.preventDefault();
    setRegMsg("");
    const res = await fetch("/api/business/dashboard", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "register_business",
        name: regName,
        cityId: regCityId,
        categoryId: regCatId,
        address: regAddress,
        iban: regIban,
        licenseCode: regLicense,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setRegMsg(data.error || "خطا در ثبت‌نام کسب‌وکار");
    } else {
      setRegMsg(
        "درخواست همکاری کسب‌وکار با وضعیت «در انتظار بررسی ادمین» ثبت شد! از پنل ادمین می‌توانید آن را تأیید کنید."
      );
      setRegName("");
      setRegAddress("");
    }
  }

  if (loading) {
    return (
      <div className="eyvan-glass rounded-3xl p-10 text-center font-bold text-slate-700">
        در حال بارگذاری پنل کسب‌وکار...
      </div>
    );
  }

  if (forbidden) {
    return (
      <div className="eyvan-glass rounded-3xl p-10 max-w-xl mx-auto text-center space-y-4">
        <Store className="w-12 h-12 text-amber-600 mx-auto" />
        <h1 className="text-xl font-extrabold text-slate-900">ورود به پنل کسب‌وکار</h1>
        <p className="text-sm text-slate-600">
          برای تست استعلام و ابطال کد تخفیف مشتریان، انتشار آفر جدید و مشاهده تسویه‌حساب‌ها، با یک کلیک وارد حساب آزمایشی «حمام سنتی و اسپا فیروزه» شوید.
        </p>
        <button
          type="button"
          onClick={quickSwitchBusiness}
          className="rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 px-6 py-3 text-sm font-extrabold shadow-md"
        >
          ورود فوری به عنوان کسب‌وکار (اسپا فیروزه)
        </button>
      </div>
    );
  }

  const activeSampleCodes = vouchers.filter((v) => v.status === "active");

  return (
    <div className="space-y-6">
      {/* Header & KPIs */}
      <div className="eyvan-glass-dark rounded-3xl p-6 text-white space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs text-amber-300 font-bold">پنل اختصاصی کسب‌وکار</div>
            <h1 className="text-xl sm:text-2xl font-extrabold mt-0.5">
              {business?.name || "کسب‌وکار جدید"}
            </h1>
            {business && (
              <p className="text-xs text-teal-100 mt-1">
                وضعیت قرارداد:{" "}
                <strong className="text-emerald-300">
                  {business.status === "approved" ? "تأییدشده و فعال" : business.status}
                </strong>{" "}
                • نرخ کمیسیون پلتفرم: {toPersianDigits(business.commissionPercent)}٪ • شبا:{" "}
                <span className="font-mono">{business.iban}</span>
              </p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-2xl bg-white/10 border border-white/15 p-3.5">
            <div className="text-xs text-teal-200">کدهای فعال منتظر مراجعه</div>
            <div className="text-xl font-extrabold mt-1">
              {toPersianDigits(stats.activeVouchersCount)} کد
            </div>
          </div>
          <div className="rounded-2xl bg-white/10 border border-white/15 p-3.5">
            <div className="text-xs text-teal-200">کدهای تأیید و مصرف‌شده</div>
            <div className="text-xl font-extrabold mt-1">
              {toPersianDigits(stats.redeemedVouchersCount)} کد
            </div>
          </div>
          <div className="rounded-2xl bg-white/10 border border-white/15 p-3.5">
            <div className="text-xs text-amber-200">مانده خالص آماده تسویه</div>
            <div className="text-lg font-extrabold text-amber-300 mt-1">
              {formatToman(stats.unsettledNetAmount)}
            </div>
          </div>
          <div className="rounded-2xl bg-white/10 border border-white/15 p-3.5">
            <div className="text-xs text-teal-200">کل درآمد خالص کسب‌وکار</div>
            <div className="text-lg font-extrabold text-emerald-300 mt-1">
              {formatToman(stats.totalNetEarned)}
            </div>
          </div>
        </div>

        {/* Sub-Tabs */}
        <div className="flex flex-wrap gap-2 pt-1">
          {[
            { id: "redeem", label: "۱. تأیید کد مشتری (Redeem)", icon: QrCode },
            { id: "offers", label: "۲. مدیریت و ثبت آفر", icon: PlusCircle },
            { id: "finance", label: "۳. فروش، تسویه و نظرات", icon: Wallet },
            { id: "register", label: "۴. ثبت‌نام کسب‌وکار جدید", icon: Building2 },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id as typeof tab)}
                className={`flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs sm:text-sm font-bold transition ${
                  tab === t.id
                    ? "bg-amber-400 text-slate-950 shadow-md"
                    : "bg-white/10 text-white hover:bg-white/20"
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB 1: REDEEM CUSTOMER VOUCHER */}
      {tab === "redeem" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 eyvan-glass rounded-3xl p-6 space-y-5">
            <div>
              <h2 className="text-lg font-extrabold text-slate-900">
                پیشخوان پذیرش مشتری و تأیید کد یک‌بارمصرف
              </h2>
              <p className="text-xs text-slate-600 mt-1">
                کد ارائه‌شده توسط مشتری را استعلام کنید و پس از اطمینان، دکمه تأیید نهایی را بزنید تا سهم شما در تسویه‌حساب ثبت شود.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                dir="ltr"
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
                placeholder="EYV-7F4K-9M2P"
                className="flex-1 rounded-2xl border border-teal-900/25 bg-white px-4 py-3 text-center font-mono text-lg font-extrabold tracking-widest uppercase focus:border-teal-700 focus:outline-none"
              />
              <button
                type="button"
                disabled={redeemLoading || !codeInput.trim()}
                onClick={() => handleCodeCheck("lookup")}
                className="rounded-2xl bg-[#0E6478] hover:bg-[#0B4F5F] text-white px-6 py-3 text-sm font-extrabold shadow-md transition"
              >
                {redeemLoading ? "در حال بررسی..." : "استعلام کد"}
              </button>
            </div>

            {/* Quick-test helper chips */}
            <div className="rounded-2xl bg-teal-950/5 border border-teal-900/15 p-3.5 space-y-2">
              <div className="text-xs font-bold text-slate-700">
                انتخاب سریع کد برای تست سناریوهای مختلف (معتبر، مصرف‌شده، نامعتبر):
              </div>
              <div className="flex flex-wrap gap-2">
                {activeSampleCodes.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => {
                      setCodeInput(v.code);
                      handleCodeCheck("lookup", v.code);
                    }}
                    className="rounded-lg bg-emerald-100 hover:bg-emerald-200 text-emerald-900 px-2.5 py-1 text-xs font-mono font-bold"
                  >
                    {v.code} (فعال)
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    setCodeInput("EYV-3H8R-5W9Q");
                    handleCodeCheck("lookup", "EYV-3H8R-5W9Q");
                  }}
                  className="rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 px-2.5 py-1 text-xs font-mono font-bold"
                >
                  EYV-3H8R-5W9Q (قبلاً مصرف‌شده)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCodeInput("EYV-FAKE-9999");
                    handleCodeCheck("lookup", "EYV-FAKE-9999");
                  }}
                  className="rounded-lg bg-rose-100 hover:bg-rose-200 text-rose-900 px-2.5 py-1 text-xs font-mono font-bold"
                >
                  EYV-FAKE-9999 (کد جعلی)
                </button>
              </div>
            </div>

            {/* Lookup / Redeem Result Card */}
            {lookupRes && (
              <div
                className={`rounded-2xl border-2 p-5 space-y-4 ${
                  lookupRes.ok
                    ? "bg-emerald-50/90 border-emerald-500"
                    : "bg-rose-50/90 border-rose-400"
                }`}
              >
                <div className="flex items-start gap-3">
                  {lookupRes.ok ? (
                    <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0" />
                  ) : (
                    <AlertCircle className="w-6 h-6 text-rose-600 shrink-0" />
                  )}
                  <div>
                    <div
                      className={`text-sm font-extrabold ${
                        lookupRes.ok ? "text-emerald-950" : "text-rose-900"
                      }`}
                    >
                      {lookupRes.message || lookupRes.error}
                    </div>
                  </div>
                </div>

                {lookupRes.voucher && (
                  <div className="rounded-xl bg-white p-4 space-y-2 text-xs border border-slate-200">
                    <div className="flex justify-between">
                      <span className="text-slate-500">خدمت خریداری‌شده:</span>
                      <span className="font-bold text-slate-900">
                        {lookupRes.voucher.offerTitle}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">نام مشتری:</span>
                      <span className="font-bold text-slate-900">
                        {lookupRes.voucher.customerName} ({lookupRes.voucher.customerMobileMasked})
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">مبلغ پرداختی مشتری:</span>
                      <span className="font-semibold">
                        {formatToman(lookupRes.voucher.unitPrice)}
                      </span>
                    </div>
                    <div className="flex justify-between text-emerald-800 font-extrabold border-t border-slate-100 pt-2 text-sm">
                      <span>
                        سهم خالص کسب‌وکار (پس از کسر{" "}
                        {toPersianDigits(lookupRes.voucher.commissionPercent)}٪ کمیسیون):
                      </span>
                      <span>{formatToman(lookupRes.voucher.businessNetShare)}</span>
                    </div>
                    {lookupRes.voucher.redeemedAt && (
                      <div className="text-rose-700 font-bold pt-1">
                        زمان مصرف قبلی: {formatJalaliDateTime(lookupRes.voucher.redeemedAt)}
                      </div>
                    )}
                  </div>
                )}

                {lookupRes.codeState === "active" && lookupRes.voucher && (
                  <button
                    type="button"
                    disabled={redeemLoading}
                    onClick={() => handleCodeCheck("redeem", lookupRes.voucher?.code)}
                    className="w-full rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white py-3.5 font-extrabold text-sm shadow-lg transition"
                  >
                    {redeemLoading
                      ? "در حال ثبت اتمیک در دیتابیس..."
                      : "تأیید نهایی کد و ثبت در لیست تسویه‌حساب"}
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Recent Vouchers Sidebar */}
          <div className="lg:col-span-5 eyvan-glass rounded-3xl p-6 space-y-4">
            <h3 className="text-base font-extrabold text-slate-900">
              فهرست کدهای صادرشده برای مجموعه شما
            </h3>
            <div className="space-y-2.5 max-h-[460px] overflow-y-auto pl-1">
              {vouchers.map((v) => (
                <div
                  key={v.id}
                  className="rounded-2xl bg-white/85 border border-teal-900/15 p-3.5 text-xs space-y-1.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-extrabold text-sm text-slate-900" dir="ltr">
                      {v.code}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-md font-bold ${
                        v.status === "active"
                          ? "bg-emerald-100 text-emerald-800"
                          : v.status === "redeemed"
                          ? "bg-blue-100 text-blue-800"
                          : "bg-rose-100 text-rose-800"
                      }`}
                    >
                      {v.status === "active"
                        ? "فعال"
                        : v.status === "redeemed"
                        ? v.isSettled
                          ? "مصرف و تسویه‌شده"
                          : "مصرف‌شده (آماده تسویه)"
                        : "باطل‌شده"}
                    </span>
                  </div>
                  <div className="font-bold text-slate-800">{v.offerTitle}</div>
                  <div className="flex justify-between text-slate-500">
                    <span>مشتری: {v.customerName}</span>
                    <span className="text-teal-800 font-bold">
                      سهم شما: {formatToman(v.unitNet)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: MANAGE & CREATE OFFERS */}
      {tab === "offers" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleCreateOffer}
            className="lg:col-span-5 eyvan-glass rounded-3xl p-6 space-y-4"
          >
            <h2 className="text-base font-extrabold text-slate-900">
              انتشار آفر تخفیف جدید
            </h2>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                عنوان خدمت / پکیج
              </label>
              <input
                type="text"
                value={offerTitle}
                onChange={(e) => setOfferTitle(e.target.value)}
                placeholder="مثلاً: پکیج ۲ ساعته حمام سنتی و ماساژ سنگ داغ"
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs focus:border-teal-700 focus:outline-none"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  قیمت اصلی (تومان)
                </label>
                <input
                  type="number"
                  dir="ltr"
                  value={offerOrigPrice}
                  onChange={(e) => setOfferOrigPrice(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-mono"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  درصد تخفیف (٪)
                </label>
                <input
                  type="number"
                  dir="ltr"
                  min={5}
                  max={90}
                  value={offerDiscount}
                  onChange={(e) => setOfferDiscount(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-mono"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  ظرفیت کل (نفر)
                </label>
                <input
                  type="number"
                  dir="ltr"
                  value={offerCap}
                  onChange={(e) => setOfferCap(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-mono"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  تصویر کاور
                </label>
                <select
                  value={offerImg}
                  onChange={(e) => setOfferImg(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                >
                  <option value="/images/offer-pool.jpg">استخر و حمام سنتی</option>
                  <option value="/images/offer-massage.jpg">ماساژ و اسپا</option>
                  <option value="/images/offer-beauty.jpg">زیبایی و پوست</option>
                  <option value="/images/offer-restaurant.jpg">رستوران ایرانی</option>
                  <option value="/images/offer-cafe.jpg">کافه‌گالری</option>
                  <option value="/images/offer-fitness.jpg">ورزش و پیلاتس</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                توضیحات خدمت
              </label>
              <textarea
                rows={3}
                value={offerDesc}
                onChange={(e) => setOfferDesc(e.target.value)}
                placeholder="جزئیات کامل خدماتی که مشتری دریافت می‌کند..."
                className="w-full rounded-xl border border-slate-300 bg-white p-3 text-xs"
              />
            </div>

            {offerMsg && (
              <div className="rounded-xl bg-emerald-50 border border-emerald-300 p-3 text-xs font-bold text-emerald-900">
                {offerMsg}
              </div>
            )}

            <button
              type="submit"
              className="w-full rounded-2xl bg-gradient-to-l from-orange-600 to-rose-700 text-white py-3 text-xs sm:text-sm font-extrabold shadow-md"
            >
              انتشار فوری آفر در سایت
            </button>
          </form>

          <div className="lg:col-span-7 eyvan-glass rounded-3xl p-6 space-y-4">
            <h2 className="text-base font-extrabold text-slate-900">
              آفرهای فعلی کسب‌وکار شما ({toPersianDigits(offers.length)})
            </h2>
            <p className="text-xs text-slate-600">
              تغییر وضعیت یا قیمت آفر فقط روی خریدهای جدید اثر می‌گذارد و سفارش‌های قبلی با همان قیمت زمان خرید (Snapshot) محفوظ می‌مانند.
            </p>
            <div className="space-y-3">
              {offers.map((o) => (
                <div
                  key={o.id}
                  className="rounded-2xl bg-white/85 border border-teal-900/15 p-4 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="font-extrabold text-sm text-slate-900">{o.title}</div>
                    <div className="text-xs text-slate-600">
                      قیمت با {toPersianDigits(o.discountPercent)}٪ تخفیف:{" "}
                      <strong className="text-teal-800">{formatToman(o.finalPrice)}</strong> •
                      فروش‌رفته: {toPersianDigits(o.capacitySold)} از{" "}
                      {toPersianDigits(o.capacityTotal)} • انقضا:{" "}
                      {formatJalali(o.voucherExpiresAt)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleOfferStatus(o.id, o.status)}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold ${
                      o.status === "active"
                        ? "bg-amber-100 text-amber-900"
                        : "bg-emerald-100 text-emerald-900"
                    }`}
                  >
                    {o.status === "active" ? (
                      <>
                        <PauseCircle className="w-4 h-4" />
                        <span>توقف موقت فروش</span>
                      </>
                    ) : (
                      <>
                        <PlayCircle className="w-4 h-4" />
                        <span>فعال‌سازی مجدد</span>
                      </>
                    )}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: SETTLEMENTS & REVIEWS */}
      {tab === "finance" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 eyvan-glass rounded-3xl p-6 space-y-4">
            <h2 className="text-base font-extrabold text-slate-900">
              اسناد تسویه‌حساب بانکی (شبا)
            </h2>
            {settlements.length === 0 ? (
              <p className="text-xs text-slate-600 bg-white/80 rounded-2xl p-4">
                هنوز سند تسویه‌ای صادر نشده است. ادمین پس از تأیید کدهای مشتریان، تسویه دوره‌ای را صادر و به شبای شما واریز می‌کند.
              </p>
            ) : (
              <div className="space-y-3">
                {settlements.map((s) => (
                  <div
                    key={s.id}
                    className="rounded-2xl bg-white/90 border border-teal-900/15 p-4 space-y-2 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-900">
                        سند تسویه #{toPersianDigits(s.id)} ({toPersianDigits(s.vouchersCount)} کد مصرف‌شده)
                      </span>
                      <span
                        className={`px-2.5 py-1 rounded-lg font-extrabold ${
                          s.status === "paid"
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {s.status === "paid" ? "واریزشده به شبا" : "در انتظار واریز بانکی"}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 pt-1">
                      <div>فروش ناخالص: {formatToman(s.grossAmount)}</div>
                      <div>کمیسیون سایت: {formatToman(s.commissionAmount)}</div>
                      <div className="font-extrabold text-emerald-800">
                        خالص واریزی: {formatToman(s.netAmount)}
                      </div>
                    </div>
                    {s.bankReference && (
                      <div className="text-slate-600 pt-1 border-t border-slate-100">
                        کد پیگیری شبا: <strong className="font-mono">{s.bankReference}</strong> •{" "}
                        {formatJalaliDateTime(s.paidAt)}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-5 eyvan-glass rounded-3xl p-6 space-y-4">
            <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
              <MessageSquare className="w-5 h-5 text-teal-700" />
              <span>نظرات مشتریان و ثبت پاسخ</span>
            </h2>
            {reviews.length === 0 ? (
              <p className="text-xs text-slate-600">هنوز نظری ثبت نشده است.</p>
            ) : (
              <div className="space-y-3">
                {reviews.map((rev) => (
                  <div
                    key={rev.id}
                    className="rounded-2xl bg-white/90 border border-teal-900/15 p-4 space-y-2 text-xs"
                  >
                    <div className="flex justify-between font-bold">
                      <span>{rev.customerName}</span>
                      <span className="text-amber-600">
                        امتیاز {toPersianDigits(rev.rating)}/۵
                      </span>
                    </div>
                    <p className="text-slate-700">{rev.comment}</p>
                    {rev.businessReply ? (
                      <div className="rounded-xl bg-teal-50 p-2.5 text-teal-950">
                        <strong>پاسخ شما:</strong> {rev.businessReply}
                      </div>
                    ) : (
                      <div className="flex gap-2 pt-1">
                        <input
                          type="text"
                          value={replyTextMap[rev.id] || ""}
                          onChange={(e) =>
                            setReplyTextMap((p) => ({ ...p, [rev.id]: e.target.value }))
                          }
                          placeholder="پاسخ محترمانه به مشتری..."
                          className="flex-1 rounded-lg border border-slate-300 px-2.5 py-1.5"
                        />
                        <button
                          type="button"
                          onClick={() => handleReplyReview(rev.id)}
                          className="rounded-lg bg-teal-700 text-white px-3 py-1.5 font-bold"
                        >
                          ارسال
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: REGISTER NEW BUSINESS */}
      {tab === "register" && (
        <form
          onSubmit={handleRegisterBusiness}
          className="max-w-2xl mx-auto eyvan-glass rounded-3xl p-6 sm:p-8 space-y-4"
        >
          <h2 className="text-lg font-extrabold text-slate-900">
            ثبت‌نام و درخواست قرارداد کسب‌وکار محلی جدید
          </h2>
          <p className="text-xs text-slate-600">
            پس از ثبت اطلاعات صنفی و شماره شبا، درخواست شما با وضعیت «در انتظار بررسی» به پنل ادمین ارسال می‌شود.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                نام تجاری کسب‌وکار
              </label>
              <input
                type="text"
                value={regName}
                onChange={(e) => setRegName(e.target.value)}
                placeholder="مثلاً: کلینیک ماساژ آرامش پارسی"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                کد جواز کسب / شناسه صنفی
              </label>
              <input
                type="text"
                dir="ltr"
                value={regLicense}
                onChange={(e) => setRegLicense(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-mono"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">شهر</label>
              <select
                value={regCityId}
                onChange={(e) => setRegCityId(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs"
              >
                {cities.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">دسته‌بندی</label>
              <select
                value={regCatId}
                onChange={(e) => setRegCatId(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs"
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              شماره شبا (به نام صاحب جواز جهت تسویه‌حساب)
            </label>
            <input
              type="text"
              dir="ltr"
              value={regIban}
              onChange={(e) => setRegIban(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-mono"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">نشانی دقیق</label>
            <input
              type="text"
              value={regAddress}
              onChange={(e) => setRegAddress(e.target.value)}
              placeholder="خیابان، کوچه، پلاک..."
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs"
              required
            />
          </div>

          {regMsg && (
            <div className="rounded-xl bg-emerald-50 border border-emerald-300 p-3 text-xs font-bold text-emerald-900">
              {regMsg}
            </div>
          )}

          <button
            type="submit"
            className="w-full rounded-2xl bg-[#0E6478] hover:bg-[#0B4F5F] text-white py-3 text-sm font-extrabold shadow-md"
          >
            ارسال مدارک برای بررسی ادمین
          </button>
        </form>
      )}
    </div>
  );
}
