"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { ShieldCheck, Ticket, Minus, Plus, Lock } from "lucide-react";
import { formatToman, toPersianDigits } from "@/lib/format";

export default function OfferPurchaseBox({
  offerId,
  originalPrice,
  discountPercent,
  finalPrice,
  remainingCapacity,
  maxPerOrder,
}: {
  offerId: number;
  originalPrice: number;
  discountPercent: number;
  finalPrice: number;
  remainingCapacity: number;
  maxPerOrder: number;
}) {
  const router = useRouter();
  const [quantity, setQuantity] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const maxAllowed = Math.min(maxPerOrder, remainingCapacity);
  const totalOriginal = originalPrice * quantity;
  const totalPayable = finalPrice * quantity;
  const totalSaved = totalOriginal - totalPayable;

  async function handleBuy() {
    setError("");
    setLoading(true);
    try {
      let res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ offerId, quantity }),
      });

      // If guest hasn't logged in yet, seamlessly sign in as demo customer so they can test checkout immediately
      if (res.status === 401) {
        await fetch("/api/auth/demo-switch", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ role: "customer" }),
        });
        window.dispatchEvent(new Event("eyvan-auth-changed"));
        res = await fetch("/api/orders", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ offerId, quantity }),
        });
      }

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "خطا در ثبت سفارش");
      } else {
        router.push(data.gatewayUrl);
      }
    } catch {
      setError("خطا در برقراری ارتباط با سرور");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="eyvan-glass rounded-3xl p-6 space-y-5 sticky top-28">
      <div className="flex items-center justify-between border-b border-teal-900/15 pb-4">
        <div>
          <div className="text-xs text-slate-500 line-through">
            قیمت اصلی: {formatToman(originalPrice)}
          </div>
          <div className="text-2xl font-extrabold text-[#0B4F5F] mt-0.5">
            {formatToman(finalPrice)}
          </div>
          <div className="text-[11px] text-emerald-700 font-bold mt-0.5">
            سود شما در هر کد: {formatToman(originalPrice - finalPrice)}
          </div>
        </div>
        <div className="rounded-2xl bg-gradient-to-l from-rose-600 to-orange-600 text-white px-4 py-2 text-center shadow-md">
          <div className="text-lg font-extrabold">{toPersianDigits(discountPercent)}٪</div>
          <div className="text-[10px]">تخفیف قطعی</div>
        </div>
      </div>

      {/* Quantity Selector */}
      <div>
        <div className="flex items-center justify-between text-xs font-bold text-slate-700 mb-2">
          <span>تعداد کد تخفیف (هر عدد = ۱ کد مجزا):</span>
          <span className="text-teal-800">
            ظرفیت باقی‌مانده: {toPersianDigits(remainingCapacity)} نفر
          </span>
        </div>

        <div className="flex items-center justify-between rounded-2xl border border-teal-900/20 bg-white px-4 py-2.5">
          <button
            type="button"
            disabled={quantity <= 1}
            onClick={() => setQuantity((q) => Math.max(1, q - 1))}
            className="h-8 w-8 rounded-xl bg-teal-50 text-teal-900 flex items-center justify-center disabled:opacity-40"
          >
            <Minus className="w-4 h-4" />
          </button>
          <span className="text-lg font-extrabold text-slate-900">
            {toPersianDigits(quantity)} عدد
          </span>
          <button
            type="button"
            disabled={quantity >= maxAllowed}
            onClick={() => setQuantity((q) => Math.min(maxAllowed, q + 1))}
            className="h-8 w-8 rounded-xl bg-teal-50 text-teal-900 flex items-center justify-center disabled:opacity-40"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Summary Receipt */}
      <div className="rounded-2xl bg-teal-950/5 p-4 space-y-2 text-xs">
        <div className="flex justify-between text-slate-600">
          <span>جمع ارزش واقعی خدمات:</span>
          <span>{formatToman(totalOriginal)}</span>
        </div>
        <div className="flex justify-between text-emerald-700 font-bold">
          <span>کسر تخفیف ایوان:</span>
          <span>{formatToman(totalSaved)} -</span>
        </div>
        <div className="border-t border-teal-900/15 pt-2 flex justify-between text-sm font-extrabold text-slate-900">
          <span>مبلغ قابل پرداخت آنلاین:</span>
          <span className="text-[#0B4F5F]">{formatToman(totalPayable)}</span>
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700 font-semibold">
          {error}
        </div>
      )}

      <button
        type="button"
        disabled={loading || remainingCapacity <= 0}
        onClick={handleBuy}
        className="w-full rounded-2xl bg-gradient-to-l from-orange-600 to-rose-700 hover:from-orange-500 hover:to-rose-600 disabled:opacity-50 text-white py-3.5 px-5 font-extrabold text-sm shadow-lg flex items-center justify-center gap-2 transition"
      >
        <Lock className="w-4 h-4" />
        <span>
          {remainingCapacity <= 0
            ? "ظرفیت تکمیل شده است"
            : loading
            ? "در حال رزرو ظرفیت و اتصال به درگاه..."
            : "پرداخت آنلاین و دریافت آنی کد تخفیف"}
        </span>
      </button>

      {/* Guarantees */}
      <div className="space-y-2 pt-1 text-[11px] text-slate-600">
        <div className="flex items-start gap-2">
          <ShieldCheck className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
          <span>
            <strong>تضمین عدم اختلاف مالی:</strong> مبلغ خدمت به طور کامل در سایت تسویه شده و در محل کسب‌وکار وجهی پرداخت نمی‌کنید.
          </span>
        </div>
        <div className="flex items-start gap-2">
          <Ticket className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
          <span>
            <strong>سیاست لغو منصفانه:</strong> تا پیش از مصرف کد و قبل از انقضا، امکان لغو و بازگشت وجه آنی از پنل کاربری وجود دارد.
          </span>
        </div>
      </div>
    </div>
  );
}
