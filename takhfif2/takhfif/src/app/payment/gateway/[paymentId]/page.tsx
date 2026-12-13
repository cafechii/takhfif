"use client";

import React, { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { ShieldCheck, CheckCircle2, XCircle, Lock, CreditCard } from "lucide-react";
import { formatToman, toPersianDigits } from "@/lib/format";

interface GatewayState {
  payment: {
    id: number;
    gatewayRef: string;
    amount: number;
    status: string;
  };
  order: {
    orderNumber: string;
    offerTitle: string;
    businessName: string;
    quantity: number;
    totalAmount: number;
  };
  signature: string;
}

export default function SandboxGatewayPage() {
  const params = useParams<{ paymentId: string }>();
  const router = useRouter();
  const [urlSig, setUrlSig] = useState("");

  const [info, setInfo] = useState<GatewayState | null>(null);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState<"success" | "failed" | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (typeof window !== "undefined") {
      const sp = new URLSearchParams(window.location.search);
      setUrlSig(sp.get("sig") || "");
    }
    async function load() {
      try {
        const res = await fetch(`/api/payments/verify?paymentId=${params.paymentId}`, {
          cache: "no-store",
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || "تراکنش یافت نشد");
        } else {
          setInfo(data);
        }
      } catch {
        setError("خطا در بارگذاری درگاه");
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [params.paymentId]);

  async function submitOutcome(outcome: "success" | "failed") {
    if (!info) return;
    setProcessing(outcome);
    setError("");
    try {
      const sig = urlSig || info.signature;
      const res = await fetch("/api/payments/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          paymentId: info.payment.id,
          outcome,
          signature: sig,
        }),
      });
      const data = await res.json();
      if (outcome === "success" && res.ok && data.ok) {
        router.push(`/account?paid=${data.orderNumber}`);
      } else {
        router.push(`/account?failed=${info.order.orderNumber}`);
      }
    } catch {
      setError("خطا در بازگشت به سایت پذیرنده");
      setProcessing(null);
    }
  }

  if (loading) {
    return (
      <div className="max-w-lg mx-auto eyvan-glass rounded-3xl p-10 text-center font-bold text-slate-700">
        در حال اتصال امن به لایه انتزاعی درگاه پرداخت...
      </div>
    );
  }

  if (error || !info) {
    return (
      <div className="max-w-lg mx-auto eyvan-glass rounded-3xl p-10 text-center space-y-4">
        <p className="text-rose-700 font-bold">{error || "خطای درگاه"}</p>
        <button
          type="button"
          onClick={() => router.push("/")}
          className="rounded-xl bg-[#0E6478] text-white px-5 py-2.5 text-sm font-bold"
        >
          بازگشت به صفحه اصلی
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-xl mx-auto">
      <div className="eyvan-glass rounded-3xl overflow-hidden shadow-2xl">
        {/* Shaparak-inspired Sandbox Header */}
        <div className="bg-gradient-to-l from-[#0B3B49] to-[#0E6478] p-6 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 rounded-2xl bg-white/15 flex items-center justify-center">
              <ShieldCheck className="w-6 h-6 text-amber-300" />
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-extrabold">
                درگاه پرداخت اینترنتی آزمایشی (لایه انتزاعی شتاب)
              </h1>
              <p className="text-xs text-teal-100">
                مجهز به امضای دیجیتال HMAC و Verify سمت سرور + Idempotency
              </p>
            </div>
          </div>
          <Lock className="w-5 h-5 text-emerald-300" />
        </div>

        <div className="p-6 sm:p-8 space-y-6">
          {/* Merchant & Order Summary */}
          <div className="rounded-2xl bg-white border border-teal-900/15 p-4 space-y-2.5 text-xs sm:text-sm">
            <div className="flex justify-between">
              <span className="text-slate-500">نام پذیرنده:</span>
              <span className="font-bold text-slate-900">پلتفرم واسط ایوان تخفیف</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">عنوان خدمت:</span>
              <span className="font-bold text-slate-900 text-left max-w-[65%] truncate">
                {info.order.offerTitle}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">کسب‌وکار ارائه‌دهنده:</span>
              <span className="font-semibold text-teal-800">{info.order.businessName}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">شماره سفارش / تعداد کد:</span>
              <span className="font-mono font-bold text-slate-800">
                {info.order.orderNumber} ({toPersianDigits(info.order.quantity)} عدد)
              </span>
            </div>
            <div className="border-t border-slate-200 pt-2.5 flex justify-between items-center">
              <span className="font-bold text-slate-700">مبلغ قابل پرداخت:</span>
              <span className="text-xl font-extrabold text-emerald-700">
                {formatToman(info.order.totalAmount)}
              </span>
            </div>
          </div>

          {/* Pre-filled Sandbox Card Visual */}
          <div className="rounded-2xl bg-slate-900 text-white p-4 flex items-center justify-between text-xs">
            <div className="flex items-center gap-3">
              <CreditCard className="w-5 h-5 text-amber-300" />
              <div>
                <div className="text-slate-400 text-[11px]">کارت آزمایشی شتاب (پرشده خودکار)</div>
                <div className="font-mono tracking-wider text-sm mt-0.5" dir="ltr">
                  6037 - 9975 - **** - 4821
                </div>
              </div>
            </div>
            <span className="rounded-lg bg-teal-500/20 text-teal-300 px-2.5 py-1 text-[11px] font-bold">
              محیط تست
            </span>
          </div>

          {/* Outcome Action Buttons */}
          <div className="space-y-3">
            <button
              type="button"
              disabled={processing !== null}
              onClick={() => submitOutcome("success")}
              className="w-full rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white py-3.5 px-5 font-extrabold text-sm shadow-lg flex items-center justify-center gap-2 transition"
            >
              <CheckCircle2 className="w-5 h-5" />
              <span>
                {processing === "success"
                  ? "در حال Verify سمت سرور و صدور کد یکتا..."
                  : "شبیه‌سازی پرداخت موفق و دریافت کد تخفیف"}
              </span>
            </button>

            <button
              type="button"
              disabled={processing !== null}
              onClick={() => submitOutcome("failed")}
              className="w-full rounded-2xl bg-white hover:bg-rose-50 text-rose-700 border border-rose-300 py-3 px-5 font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition"
            >
              <XCircle className="w-4 h-4" />
              <span>
                {processing === "failed"
                  ? "در حال آزادسازی ظرفیت رزروشده..."
                  : "انصراف یا شبیه‌سازی پرداخت ناموفق (تست برگشت ظرفیت)"}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
