"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Ticket,
  Copy,
  CheckCircle2,
  RotateCcw,
  Star,
  Store,
  AlertTriangle,
  Sparkles,
  ExternalLink,
} from "lucide-react";
import {
  formatToman,
  formatJalali,
  formatJalaliDateTime,
  toPersianDigits,
} from "@/lib/format";

interface ReviewItem {
  id: number;
  rating: number;
  comment: string;
  businessReply: string | null;
}

interface VoucherItem {
  id: number;
  code: string;
  status: "active" | "redeemed" | "expired" | "cancelled";
  expiresAt: string;
  redeemedAt: string | null;
  review: ReviewItem | null;
}

interface OrderItem {
  id: number;
  orderNumber: string;
  offerTitle: string;
  businessName: string;
  quantity: number;
  unitOriginalPrice: number;
  discountPercent: number;
  unitPrice: number;
  totalAmount: number;
  commissionPercent: number;
  status: "pending_payment" | "paid" | "failed" | "cancelled" | "refunded";
  cancelReason: string | null;
  paidAt: string | null;
  createdAt: string;
  vouchers: VoucherItem[];
  refund: {
    amount: number;
    gatewayRefundRef: string | null;
    reason: string;
  } | null;
}

function MiniQrPattern({ code }: { code: string }) {
  // Deterministic 5x5 visual matrix from voucher code
  const bits: boolean[] = [];
  for (let i = 0; i < 25; i++) {
    const ch = code.charCodeAt(i % code.length);
    bits.push(((ch + i * 7) & 1) === 1);
  }
  return (
    <div className="grid grid-cols-5 gap-0.5 p-1.5 bg-white rounded-lg border border-slate-300 shrink-0">
      {bits.map((on, idx) => (
        <span
          key={idx}
          className={`w-2 h-2 rounded-[1px] ${on ? "bg-[#0B3B49]" : "bg-slate-100"}`}
        />
      ))}
    </div>
  );
}

export default function CustomerAccountPage() {
  const router = useRouter();
  const [orders, setOrders] = useState<OrderItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [unauthenticated, setUnauthenticated] = useState(false);
  const [paidOrderBanner, setPaidOrderBanner] = useState("");
  const [failedOrderBanner, setFailedOrderBanner] = useState("");
  const [copiedCode, setCopiedCode] = useState("");
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState("");

  // Review state per voucherId
  const [reviewOpenId, setReviewOpenId] = useState<number | null>(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/orders", { cache: "no-store" });
      if (res.status === 401) {
        setUnauthenticated(true);
        setOrders([]);
      } else if (res.ok) {
        const data = await res.json();
        setUnauthenticated(false);
        setOrders(data.orders || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const sp = new URLSearchParams(window.location.search);
      setPaidOrderBanner(sp.get("paid") || "");
      setFailedOrderBanner(sp.get("failed") || "");
    }
    fetchOrders();
    const onAuth = () => fetchOrders();
    window.addEventListener("eyvan-auth-changed", onAuth);
    return () => window.removeEventListener("eyvan-auth-changed", onAuth);
  }, [fetchOrders]);

  async function quickSignInCustomer() {
    await fetch("/api/auth/demo-switch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role: "customer" }),
    });
    window.dispatchEvent(new Event("eyvan-auth-changed"));
    fetchOrders();
  }

  async function handleCopy(code: string) {
    await navigator.clipboard.writeText(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(""), 2500);
  }

  async function handleTestInBusinessPanel(code: string) {
    await fetch("/api/auth/demo-switch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role: "business_owner" }),
    });
    window.dispatchEvent(new Event("eyvan-auth-changed"));
    router.push(`/business?code=${encodeURIComponent(code)}`);
  }

  async function handleRefund(orderNumber: string) {
    setActionLoading(orderNumber);
    setToastMsg("");
    try {
      const res = await fetch(`/api/orders/${orderNumber}/refund`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: "لغو آنلاین توسط مشتری پیش از مصرف کد" }),
      });
      const data = await res.json();
      if (!res.ok) {
        setToastMsg(data.error || "خطا در بازگشت وجه");
      } else {
        setToastMsg(
          `سفارش ${orderNumber} با موفقیت لغو شد و مبلغ به کارت شما مسترد گردید (مرجع: ${data.gatewayRefundRef}).`
        );
        await fetchOrders();
      }
    } finally {
      setActionLoading(null);
    }
  }

  async function submitReview(voucherId: number) {
    setActionLoading(`rev-${voucherId}`);
    try {
      const res = await fetch(`/api/vouchers/${voucherId}/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rating, comment }),
      });
      const data = await res.json();
      if (!res.ok) {
        setToastMsg(data.error || "خطا در ثبت نظر");
      } else {
        setToastMsg("نظر و امتیاز شما با موفقیت منتشر شد!");
        setReviewOpenId(null);
        setComment("");
        await fetchOrders();
      }
    } finally {
      setActionLoading(null);
    }
  }

  if (loading) {
    return (
      <div className="eyvan-glass rounded-3xl p-10 text-center font-bold text-slate-700">
        در حال بارگذاری سفارش‌ها و کدهای تخفیف شما...
      </div>
    );
  }

  if (unauthenticated) {
    return (
      <div className="eyvan-glass rounded-3xl p-10 max-w-xl mx-auto text-center space-y-4">
        <Ticket className="w-12 h-12 text-teal-700 mx-auto" />
        <h1 className="text-xl font-extrabold text-slate-900">
          مشاهده سفارش‌ها و کدهای تخفیف مشتری
        </h1>
        <p className="text-sm text-slate-600">
          برای دیدن کدهای تخفیف فعال، تست لغو سفارش یا ثبت نظر، با یک کلیک وارد حساب مشتری آزمایشی شوید یا از دکمه ورود OTP در بالای صفحه استفاده کنید.
        </p>
        <button
          type="button"
          onClick={quickSignInCustomer}
          className="rounded-2xl bg-gradient-to-l from-orange-600 to-rose-700 text-white px-6 py-3 text-sm font-extrabold shadow-md"
        >
          ورود فوری به عنوان مشتری (سارا محمدی)
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="eyvan-glass-dark rounded-3xl p-6 text-white flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold flex items-center gap-2">
            <Ticket className="w-6 h-6 text-amber-300" />
            <span>کدهای تخفیف و سفارش‌های من</span>
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-teal-100">
            کد فعال خود را هنگام مراجعه به کسب‌وکار ارائه دهید. قیمت و درصد تخفیف زمان خرید به صورت ثابت (Snapshot) در هر سفارش قفل شده است.
          </p>
        </div>
        <Link
          href="/"
          className="rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 px-4 py-2.5 text-xs sm:text-sm font-extrabold transition"
        >
          + خرید خدمت جدید
        </Link>
      </div>

      {paidOrderBanner && (
        <div className="rounded-2xl bg-emerald-600 text-white p-4 shadow-lg flex items-center gap-3 text-sm font-bold">
          <CheckCircle2 className="w-6 h-6 shrink-0" />
          <span>
            پرداخت سفارش {paidOrderBanner} با موفقیت تأیید شد و کد یک‌بارمصرف شما صادر گردید!
          </span>
        </div>
      )}

      {failedOrderBanner && (
        <div className="rounded-2xl bg-rose-600 text-white p-4 shadow-lg flex items-center gap-3 text-sm font-bold">
          <AlertTriangle className="w-6 h-6 shrink-0" />
          <span>
            پرداخت سفارش {failedOrderBanner} ناموفق بود و ظرفیت رزروشده به آفر بازگردانده شد.
          </span>
        </div>
      )}

      {toastMsg && (
        <div className="eyvan-glass rounded-2xl border-r-4 border-teal-700 p-4 text-xs sm:text-sm font-bold text-slate-900 flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-teal-700 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {orders.length === 0 ? (
        <div className="eyvan-glass rounded-3xl p-12 text-center space-y-4">
          <p className="text-base font-bold text-slate-800">هنوز سفارشی ثبت نکرده‌اید.</p>
          <Link
            href="/"
            className="inline-block rounded-xl bg-[#0E6478] text-white px-5 py-2.5 text-sm font-bold"
          >
            مشاهده آفرهای تخفیف‌دار
          </Link>
        </div>
      ) : (
        <div className="space-y-5">
          {orders.map((ord) => {
            const allActive =
              ord.status === "paid" &&
              ord.vouchers.length > 0 &&
              ord.vouchers.every((v) => v.status === "active");

            return (
              <div key={ord.id} className="eyvan-glass rounded-3xl p-5 sm:p-6 space-y-4">
                {/* Order Top Row */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-teal-900/15 pb-4">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-xs font-bold bg-teal-950/10 text-teal-950 px-2.5 py-1 rounded-lg">
                        {ord.orderNumber}
                      </span>
                      <span
                        className={`text-xs font-extrabold px-2.5 py-1 rounded-lg ${
                          ord.status === "paid"
                            ? "bg-emerald-100 text-emerald-800"
                            : ord.status === "refunded"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-rose-100 text-rose-800"
                        }`}
                      >
                        {ord.status === "paid"
                          ? "پرداخت‌شده"
                          : ord.status === "refunded"
                          ? "لغو و بازگشت وجه شده"
                          : ord.status === "failed"
                          ? "پرداخت ناموفق"
                          : "در انتظار پرداخت"}
                      </span>
                      <span className="text-xs text-slate-500">
                        ثبت‌شده در {formatJalaliDateTime(ord.createdAt)}
                      </span>
                    </div>

                    <h2 className="mt-2 text-base sm:text-lg font-extrabold text-slate-900">
                      {ord.offerTitle}
                    </h2>
                    <div className="mt-0.5 text-xs text-teal-800 font-semibold flex items-center gap-1">
                      <Store className="w-3.5 h-3.5" />
                      <span>{ord.businessName}</span>
                    </div>
                  </div>

                  {/* Snapshot Receipt Box */}
                  <div className="rounded-2xl bg-white/80 border border-teal-900/15 px-4 py-2.5 text-xs space-y-1">
                    <div className="text-slate-500">
                      Snapshot قفل‌شده: {toPersianDigits(ord.discountPercent)}٪ تخفیف از{" "}
                      {formatToman(ord.unitOriginalPrice)}
                    </div>
                    <div className="text-sm font-extrabold text-[#0B4F5F]">
                      پرداختی کل ({toPersianDigits(ord.quantity)} عدد):{" "}
                      {formatToman(ord.totalAmount)}
                    </div>
                  </div>
                </div>

                {/* Vouchers List */}
                {ord.vouchers.length > 0 && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {ord.vouchers.map((v) => (
                      <div
                        key={v.id}
                        className={`rounded-2xl border p-4 space-y-3 ${
                          v.status === "active"
                            ? "bg-white border-teal-600/35 shadow-sm"
                            : v.status === "redeemed"
                            ? "bg-slate-50/90 border-slate-300"
                            : "bg-rose-50/50 border-rose-200"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3">
                            <MiniQrPattern code={v.code} />
                            <div>
                              <div className="text-[11px] text-slate-500">کد یک‌بارمصرف:</div>
                              <div
                                dir="ltr"
                                className="font-mono text-base sm:text-lg font-extrabold tracking-wider text-slate-900"
                              >
                                {v.code}
                              </div>
                              <div className="text-[11px] text-slate-500">
                                انقضا: {formatJalali(v.expiresAt)}
                              </div>
                            </div>
                          </div>

                          <span
                            className={`text-xs font-extrabold px-2.5 py-1 rounded-lg ${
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
                              ? "استفاده‌شده"
                              : v.status === "cancelled"
                              ? "باطل‌شده"
                              : "منقضی"}
                          </span>
                        </div>

                        {v.status === "active" && (
                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => handleCopy(v.code)}
                              className="inline-flex items-center gap-1 rounded-xl bg-teal-50 hover:bg-teal-100 text-teal-900 px-3 py-1.5 text-xs font-bold transition"
                            >
                              <Copy className="w-3.5 h-3.5" />
                              <span>
                                {copiedCode === v.code ? "کپی شد!" : "کپی کد"}
                              </span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleTestInBusinessPanel(v.code)}
                              className="inline-flex items-center gap-1 rounded-xl bg-[#0E6478] hover:bg-[#0B4F5F] text-white px-3 py-1.5 text-xs font-bold transition"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                              <span>ارسال مستقیم کد به پنل کسب‌وکار برای تست تأیید</span>
                            </button>
                          </div>
                        )}

                        {v.status === "redeemed" && (
                          <div className="pt-1 space-y-2 border-t border-slate-200 text-xs">
                            <div className="text-slate-600">
                              مصرف‌شده در تاریخ: {formatJalaliDateTime(v.redeemedAt)}
                            </div>
                            {v.review ? (
                              <div className="rounded-xl bg-amber-50/80 border border-amber-200 p-2.5">
                                <div className="font-bold text-amber-900 flex items-center gap-1">
                                  <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                                  <span>امتیاز ثبت‌شده شما: {toPersianDigits(v.review.rating)} از ۵</span>
                                </div>
                                <p className="text-slate-700 mt-1">{v.review.comment}</p>
                              </div>
                            ) : reviewOpenId === v.id ? (
                              <div className="space-y-2 bg-white rounded-xl p-3 border border-teal-200">
                                <div className="flex items-center gap-2">
                                  <span className="font-bold">امتیاز شما:</span>
                                  {[1, 2, 3, 4, 5].map((num) => (
                                    <button
                                      key={num}
                                      type="button"
                                      onClick={() => setRating(num)}
                                      className={`px-2 py-0.5 rounded-md font-bold ${
                                        rating >= num
                                          ? "bg-amber-400 text-slate-950"
                                          : "bg-slate-100 text-slate-500"
                                      }`}
                                    >
                                      {toPersianDigits(num)} ★
                                    </button>
                                  ))}
                                </div>
                                <textarea
                                  rows={2}
                                  value={comment}
                                  onChange={(e) => setComment(e.target.value)}
                                  placeholder="تجربه خود از مراجعه و کیفیت خدمت را بنویسید..."
                                  className="w-full rounded-xl border border-slate-300 p-2 text-xs focus:border-teal-700 focus:outline-none"
                                />
                                <div className="flex gap-2">
                                  <button
                                    type="button"
                                    disabled={actionLoading === `rev-${v.id}`}
                                    onClick={() => submitReview(v.id)}
                                    className="rounded-lg bg-teal-700 text-white px-3 py-1.5 font-bold"
                                  >
                                    ثبت نظر
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setReviewOpenId(null)}
                                    className="rounded-lg bg-slate-200 text-slate-700 px-3 py-1.5"
                                  >
                                    انصراف
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setReviewOpenId(v.id);
                                  setRating(5);
                                  setComment("");
                                }}
                                className="inline-flex items-center gap-1 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 px-3 py-1.5 font-bold transition"
                              >
                                <Star className="w-3.5 h-3.5" />
                                <span>ثبت نظر و امتیاز برای این خدمت</span>
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {/* Refund Action or Refund Info */}
                {allActive && (
                  <div className="flex items-center justify-between flex-wrap gap-2 pt-2 border-t border-teal-900/10">
                    <span className="text-xs text-slate-600">
                      هنوز از کد استفاده نکرده‌اید؟ طبق سیاست لغو، امکان ابطال کد و بازگشت آنی وجه وجود دارد.
                    </span>
                    <button
                      type="button"
                      disabled={actionLoading === ord.orderNumber}
                      onClick={() => handleRefund(ord.orderNumber)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-rose-300 bg-white hover:bg-rose-50 text-rose-700 px-3.5 py-2 text-xs font-bold transition"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>
                        {actionLoading === ord.orderNumber
                          ? "در حال بازگشت وجه..."
                          : "لغو سفارش و استرداد آنی وجه"}
                      </span>
                    </button>
                  </div>
                )}

                {ord.refund && (
                  <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-950">
                    <strong>اطلاعات بازگشت وجه:</strong> مبلغ {formatToman(ord.refund.amount)} با کد رهگیری{" "}
                    <span className="font-mono font-bold">{ord.refund.gatewayRefundRef}</span> به حساب شما مسترد شد. ({ord.refund.reason})
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
