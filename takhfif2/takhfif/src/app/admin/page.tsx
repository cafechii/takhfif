"use client";

import React, { useEffect, useState, useCallback } from "react";
import {
  ShieldCheck,
  Building2,
  Wallet,
  Receipt,
  FileClock,
  CheckCircle2,
  XCircle,
  Ban,
  Sparkles,
  RotateCcw,
} from "lucide-react";
import { formatToman, formatJalaliDateTime, toPersianDigits } from "@/lib/format";

interface AdminBiz {
  id: number;
  name: string;
  ownerName: string;
  ownerMobile: string;
  cityName: string;
  categoryName: string;
  iban: string;
  licenseCode: string;
  status: string;
  commissionPercent: number;
}

interface AdminOrder {
  id: number;
  orderNumber: string;
  offerTitle: string;
  businessName: string;
  customerName: string;
  quantity: number;
  totalAmount: number;
  commissionPercent: number;
  commissionAmount: number;
  businessAmount: number;
  status: string;
  createdAt: string;
}

interface AdminSettlement {
  id: number;
  businessName: string;
  iban: string;
  grossAmount: number;
  commissionAmount: number;
  netAmount: number;
  vouchersCount: number;
  status: string;
  bankReference: string | null;
  paidAt: string | null;
  createdAt: string;
}

interface UnsettledBizPool {
  businessId: number;
  businessName: string;
  count: number;
  gross: number;
  commission: number;
  net: number;
}

interface AuditItem {
  id: number;
  actorRole: string;
  action: string;
  entityType: string;
  entityId: string;
  details: string;
  createdAt: string;
}

export default function AdminPanelPage() {
  const [tab, setTab] = useState<"businesses" | "settlements" | "orders" | "logs">(
    "businesses"
  );
  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);

  const [kpis, setKpis] = useState({
    totalGmv: 0,
    totalCommission: 0,
    activeOffersCount: 0,
    pendingBusinessesCount: 0,
    unsettledVouchersCount: 0,
  });
  const [businesses, setBusinesses] = useState<AdminBiz[]>([]);
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [settlements, setSettlements] = useState<AdminSettlement[]>([]);
  const [unsettledPool, setUnsettledPool] = useState<UnsettledBizPool[]>([]);
  const [logs, setLogs] = useState<AuditItem[]>([]);

  const [commInputs, setCommInputs] = useState<Record<number, string>>({});
  const [bankRefInputs, setBankRefInputs] = useState<Record<number, string>>({});
  const [toast, setToast] = useState("");
  const [busy, setBusy] = useState(false);

  const loadAdmin = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/overview", { cache: "no-store" });
      if (res.status === 403) {
        setForbidden(true);
      } else if (res.ok) {
        const data = await res.json();
        setForbidden(false);
        setKpis(data.kpis);
        setBusinesses(data.businesses || []);
        setOrders(data.orders || []);
        setSettlements(data.settlements || []);
        setUnsettledPool(data.unsettledPool || []);
        setLogs(data.auditLogs || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAdmin();
    const onAuth = () => loadAdmin();
    window.addEventListener("eyvan-auth-changed", onAuth);
    return () => window.removeEventListener("eyvan-auth-changed", onAuth);
  }, [loadAdmin]);

  async function quickSwitchAdmin() {
    await fetch("/api/auth/demo-switch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role: "admin" }),
    });
    window.dispatchEvent(new Event("eyvan-auth-changed"));
    loadAdmin();
  }

  async function runAdminAction(payload: Record<string, unknown>, successText: string) {
    setBusy(true);
    setToast("");
    try {
      const res = await fetch("/api/admin/overview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setToast(data.error || "خطا در اجرای عملیات");
      } else {
        setToast(successText);
        await loadAdmin();
      }
    } finally {
      setBusy(false);
    }
  }

  async function adminForceRefund(orderNumber: string) {
    setBusy(true);
    setToast("");
    try {
      const res = await fetch(`/api/orders/${orderNumber}/refund`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: "بازگشت وجه مدیریتی توسط ادمین پلتفرم" }),
      });
      const data = await res.json();
      if (!res.ok) {
        setToast(data.error || "خطا در بازگشت وجه");
      } else {
        setToast(`سفارش ${orderNumber} توسط ادمین ابطال و بازگشت وجه شد.`);
        await loadAdmin();
      }
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <div className="eyvan-glass rounded-3xl p-10 text-center font-bold text-slate-700">
        در حال بارگذاری مرکز فرماندهی ادمین...
      </div>
    );
  }

  if (forbidden) {
    return (
      <div className="eyvan-glass rounded-3xl p-10 max-w-xl mx-auto text-center space-y-4">
        <ShieldCheck className="w-12 h-12 text-teal-700 mx-auto" />
        <h1 className="text-xl font-extrabold text-slate-900">پنل مدیریت کل (ادمین)</h1>
        <p className="text-sm text-slate-600">
          برای تأیید کسب‌وکارهای جدید، صدور اسناد تسویه‌حساب شبا و مشاهده لاگ حسابرسی امنیتی، با یک کلیک وارد نقش ادمین شوید.
        </p>
        <button
          type="button"
          onClick={quickSwitchAdmin}
          className="rounded-2xl bg-cyan-600 hover:bg-cyan-500 text-white px-6 py-3 text-sm font-extrabold shadow-md"
        >
          ورود فوری به عنوان ادمین پلتفرم
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* KPI Header */}
      <div className="eyvan-glass-dark rounded-3xl p-6 text-white space-y-5">
        <div>
          <div className="text-xs text-cyan-300 font-bold">مرکز مدیریت و نظارت مالی</div>
          <h1 className="text-xl sm:text-2xl font-extrabold mt-0.5">
            پنل مدیریت پلتفرم ایوان تخفیف
          </h1>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-2xl bg-white/10 border border-white/15 p-3.5">
            <div className="text-xs text-teal-200">حجم کل فروش (GMV)</div>
            <div className="text-lg font-extrabold mt-1">
              {formatToman(kpis.totalGmv)}
            </div>
          </div>
          <div className="rounded-2xl bg-white/10 border border-white/15 p-3.5">
            <div className="text-xs text-emerald-200">درآمد خالص کمیسیون سایت</div>
            <div className="text-lg font-extrabold text-emerald-300 mt-1">
              {formatToman(kpis.totalCommission)}
            </div>
          </div>
          <div className="rounded-2xl bg-white/10 border border-white/15 p-3.5">
            <div className="text-xs text-amber-200">کسب‌وکارهای در انتظار تأیید</div>
            <div className="text-xl font-extrabold text-amber-300 mt-1">
              {toPersianDigits(kpis.pendingBusinessesCount)} مورد
            </div>
          </div>
          <div className="rounded-2xl bg-white/10 border border-white/15 p-3.5">
            <div className="text-xs text-cyan-200">کدهای مصرف‌شده آماده تسویه</div>
            <div className="text-xl font-extrabold text-cyan-300 mt-1">
              {toPersianDigits(kpis.unsettledVouchersCount)} کد
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 pt-1">
          {[
            { id: "businesses", label: "۱. کسب‌وکارها و کمیسیون", icon: Building2 },
            { id: "settlements", label: "۲. تسویه‌حساب با کسب‌وکار", icon: Wallet },
            { id: "orders", label: "۳. سفارش‌ها و بازگشت وجه", icon: Receipt },
            { id: "logs", label: "۴. لاگ امنیتی (Audit Logs)", icon: FileClock },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id as typeof tab)}
                className={`flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs sm:text-sm font-bold transition ${
                  tab === t.id
                    ? "bg-cyan-300 text-slate-950 shadow-md"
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

      {toast && (
        <div className="eyvan-glass rounded-2xl border-r-4 border-teal-700 p-4 text-xs sm:text-sm font-bold text-slate-900 flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-teal-700 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* TAB 1: BUSINESSES */}
      {tab === "businesses" && (
        <div className="space-y-4">
          {businesses.map((b) => (
            <div
              key={b.id}
              className="eyvan-glass rounded-3xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
            >
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-base font-extrabold text-slate-900">{b.name}</h2>
                  <span
                    className={`text-xs font-extrabold px-2.5 py-0.5 rounded-lg ${
                      b.status === "approved"
                        ? "bg-emerald-100 text-emerald-800"
                        : b.status === "pending_review"
                        ? "bg-amber-100 text-amber-800"
                        : "bg-rose-100 text-rose-800"
                    }`}
                  >
                    {b.status === "approved"
                      ? "تأییدشده"
                      : b.status === "pending_review"
                      ? "در انتظار بررسی مدارک"
                      : b.status === "suspended"
                      ? "معلق"
                      : "ردشده"}
                  </span>
                  <span className="text-xs text-slate-500">
                    {b.cityName} • {b.categoryName}
                  </span>
                </div>
                <div className="text-xs text-slate-600">
                  مالک: <strong>{b.ownerName}</strong> ({toPersianDigits(b.ownerMobile)}) • جواز:{" "}
                  <span className="font-mono">{b.licenseCode}</span> • شبا:{" "}
                  <span className="font-mono">{b.iban}</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1 bg-white rounded-xl border border-slate-300 px-2.5 py-1.5 text-xs">
                  <span>کمیسیون٪:</span>
                  <input
                    type="number"
                    dir="ltr"
                    min={1}
                    max={50}
                    value={commInputs[b.id] ?? String(b.commissionPercent)}
                    onChange={(e) =>
                      setCommInputs((p) => ({ ...p, [b.id]: e.target.value }))
                    }
                    className="w-12 text-center font-mono font-bold focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      runAdminAction(
                        {
                          action: "update_commission",
                          businessId: b.id,
                          commissionPercent: Number(
                            commInputs[b.id] ?? b.commissionPercent
                          ),
                        },
                        `نرخ کمیسیون «${b.name}» برای سفارش‌های آینده به‌روز شد.`
                      )
                    }
                    className="text-teal-700 font-extrabold hover:underline"
                  >
                    ذخیره
                  </button>
                </div>

                {b.status !== "approved" && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      runAdminAction(
                        {
                          action: "approve_business",
                          businessId: b.id,
                          commissionPercent: Number(
                            commInputs[b.id] ?? b.commissionPercent
                          ),
                        },
                        `کسب‌وکار «${b.name}» با موفقیت تأیید شد!`
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white px-3.5 py-2 text-xs font-bold"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>تأیید همکاری</span>
                  </button>
                )}

                {b.status === "pending_review" && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      runAdminAction(
                        {
                          action: "reject_business",
                          businessId: b.id,
                          rejectReason: "عدم تطابق تصویر جواز کسب با نام صاحب شبا",
                        },
                        `درخواست «${b.name}» رد شد.`
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-xl bg-rose-100 text-rose-800 px-3 py-2 text-xs font-bold"
                  >
                    <XCircle className="w-4 h-4" />
                    <span>رد مدارک</span>
                  </button>
                )}

                {b.status === "approved" && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      runAdminAction(
                        { action: "suspend_business", businessId: b.id },
                        `کسب‌وکار «${b.name}» موقتاً تعلیق شد.`
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-xl bg-amber-100 text-amber-900 px-3 py-2 text-xs font-bold"
                  >
                    <Ban className="w-4 h-4" />
                    <span>تعلیق</span>
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB 2: SETTLEMENTS ENGINE */}
      {tab === "settlements" && (
        <div className="space-y-6">
          {/* Unsettled Pool */}
          <div className="eyvan-glass rounded-3xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-extrabold text-slate-900">
                  کدهای تأییدشده آماده صدور سند تسویه
                </h2>
                <p className="text-xs text-slate-600">
                  هر کد مصرف‌شده با محدودیت یکتایی در جدول <code className="font-mono">settlement_items</code> قفل می‌شود تا هرگز دو بار تسویه نشود.
                </p>
              </div>
              <button
                type="button"
                disabled={busy || unsettledPool.length === 0}
                onClick={() =>
                  runAdminAction(
                    { action: "generate_settlements" },
                    "اسناد تسویه‌حساب جدید با کسر کمیسیون صادر شدند!"
                  )
                }
                className="rounded-2xl bg-gradient-to-l from-orange-600 to-rose-700 disabled:opacity-40 text-white px-5 py-2.5 text-xs sm:text-sm font-extrabold shadow-md"
              >
                صدور دسته تسویه‌حساب از کدهای مصرف‌شده
              </button>
            </div>

            {unsettledPool.length === 0 ? (
              <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 text-xs text-emerald-900 font-semibold">
                در حال حاضر تمام کدهای مصرف‌شده دارای سند تسویه هستند. (برای تست، یک کد فعال را در پنل کسب‌وکار تأیید کنید!)
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {unsettledPool.map((p) => (
                  <div
                    key={p.businessId}
                    className="rounded-2xl bg-white border border-teal-900/15 p-4 text-xs space-y-1.5"
                  >
                    <div className="font-extrabold text-sm text-slate-900">
                      {p.businessName} ({toPersianDigits(p.count)} کد)
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <span>ناخالص: {formatToman(p.gross)}</span>
                      <span>کمیسیون سایت: {formatToman(p.commission)}</span>
                    </div>
                    <div className="font-extrabold text-emerald-800 pt-1">
                      خالص قابل پرداخت به کسب‌وکار: {formatToman(p.net)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Settlements List */}
          <div className="eyvan-glass rounded-3xl p-6 space-y-4">
            <h2 className="text-base font-extrabold text-slate-900">
              فهرست اسناد تسویه و ثبت شماره پیگیری شبا
            </h2>
            <div className="space-y-3">
              {settlements.map((s) => (
                <div
                  key={s.id}
                  className="rounded-2xl bg-white/90 border border-teal-900/15 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 text-xs"
                >
                  <div className="space-y-1">
                    <div className="font-extrabold text-sm text-slate-900">
                      سند #{toPersianDigits(s.id)} — {s.businessName} (
                      {toPersianDigits(s.vouchersCount)} کد)
                    </div>
                    <div className="text-slate-600 font-mono">{s.iban}</div>
                    <div className="flex flex-wrap gap-4 pt-1">
                      <span>ناخالص: {formatToman(s.grossAmount)}</span>
                      <span>کسر کمیسیون: {formatToman(s.commissionAmount)}</span>
                      <strong className="text-emerald-800">
                        خالص واریزی: {formatToman(s.netAmount)}
                      </strong>
                    </div>
                  </div>

                  {s.status === "paid" ? (
                    <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2 text-emerald-900 font-bold">
                      پرداخت‌شده • کد پیگیری شبا:{" "}
                      <span className="font-mono">{s.bankReference}</span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        dir="ltr"
                        value={
                          bankRefInputs[s.id] ?? `SHABA-1404-${1000 + s.id}`
                        }
                        onChange={(e) =>
                          setBankRefInputs((p) => ({ ...p, [s.id]: e.target.value }))
                        }
                        placeholder="شماره پیگیری شبا"
                        className="rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-xs"
                      />
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          runAdminAction(
                            {
                              action: "mark_settlement_paid",
                              settlementId: s.id,
                              bankReference:
                                bankRefInputs[s.id] ?? `SHABA-1404-${1000 + s.id}`,
                            },
                            `تسویه #${s.id} با ثبت شماره پیگیری بانکی نهایی شد.`
                          )
                        }
                        className="rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white px-4 py-2 font-extrabold"
                      >
                        ثبت واریز شبا
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: ALL ORDERS */}
      {tab === "orders" && (
        <div className="eyvan-glass rounded-3xl p-6 space-y-4">
          <h2 className="text-base font-extrabold text-slate-900">
            تمامی سفارش‌های سیستم (همراه با Snapshot کمیسیون و قیمت)
          </h2>
          <div className="space-y-3">
            {orders.map((o) => (
              <div
                key={o.id}
                className="rounded-2xl bg-white/90 border border-teal-900/15 p-4 flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-slate-900">
                      {o.orderNumber}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-md font-bold ${
                        o.status === "paid"
                          ? "bg-emerald-100 text-emerald-800"
                          : o.status === "refunded"
                          ? "bg-amber-100 text-amber-800"
                          : "bg-rose-100 text-rose-800"
                      }`}
                    >
                      {o.status}
                    </span>
                    <span className="text-slate-500">
                      خریدار: {o.customerName}
                    </span>
                  </div>
                  <div className="font-bold text-slate-800">
                    {o.offerTitle} ({o.businessName})
                  </div>
                  <div className="text-slate-600">
                    کل پرداختی: <strong>{formatToman(o.totalAmount)}</strong> • کمیسیون (
                    {toPersianDigits(o.commissionPercent)}٪):{" "}
                    {formatToman(o.commissionAmount)} • سهم کسب‌وکار:{" "}
                    {formatToman(o.businessAmount)}
                  </div>
                </div>

                {o.status === "paid" && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => adminForceRefund(o.orderNumber)}
                    className="inline-flex items-center gap-1 rounded-xl border border-rose-300 bg-rose-50 hover:bg-rose-100 text-rose-800 px-3 py-2 font-bold"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>بازگشت وجه مدیریتی</span>
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: AUDIT LOGS */}
      {tab === "logs" && (
        <div className="eyvan-glass rounded-3xl p-6 space-y-4">
          <h2 className="text-base font-extrabold text-slate-900">
            لاگ غیرقابل‌ویرایش عملیات حساس (Audit Trail)
          </h2>
          <div className="space-y-2">
            {logs.map((l) => (
              <div
                key={l.id}
                className="rounded-xl bg-white/90 border border-slate-200 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-extrabold text-teal-800 bg-teal-50 px-2 py-0.5 rounded">
                      {l.action}
                    </span>
                    <span className="text-slate-500">
                      نقش: {l.actorRole} • موجودیت: {l.entityType} #{l.entityId}
                    </span>
                  </div>
                  <div className="text-slate-800 font-medium">{l.details}</div>
                </div>
                <span className="text-slate-500 text-[11px]">
                  {formatJalaliDateTime(l.createdAt)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
