"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Ticket,
  Store,
  ShieldCheck,
  Compass,
  BookOpen,
  UserCheck,
  LogIn,
  LogOut,
  Eye,
  EyeOff,
  X,
  CheckCircle2,
} from "lucide-react";
import { toPersianDigits } from "@/lib/format";

interface SessionUser {
  id: number;
  mobile: string;
  fullName: string;
  role: "customer" | "business_owner" | "admin";
  businessName?: string;
  businessStatus?: string;
}

export default function SiteHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [switching, setSwitching] = useState<string | null>(null);
  const [peekGarden, setPeekGarden] = useState(false);

  // OTP Modal state
  const [otpOpen, setOtpOpen] = useState(false);
  const [mobileInput, setMobileInput] = useState("09121112233");
  const [nameInput, setNameInput] = useState("");
  const [otpStep, setOtpStep] = useState<"mobile" | "code">("mobile");
  const [otpCode, setOtpCode] = useState("");
  const [sandboxOtpHint, setSandboxOtpHint] = useState("");
  const [otpError, setOtpError] = useState("");
  const [otpLoading, setOtpLoading] = useState(false);

  const fetchMe = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setUser(data.user ?? null);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    fetchMe();
  }, [fetchMe, pathname]);

  useEffect(() => {
    const handler = () => fetchMe();
    window.addEventListener("eyvan-auth-changed", handler);
    return () => window.removeEventListener("eyvan-auth-changed", handler);
  }, [fetchMe]);

  useEffect(() => {
    if (peekGarden) {
      document.body.classList.add("garden-peek-mode");
    } else {
      document.body.classList.remove("garden-peek-mode");
    }
  }, [peekGarden]);

  async function handleDemoSwitch(role: "customer" | "business_owner" | "admin") {
    setSwitching(role);
    try {
      const res = await fetch("/api/auth/demo-switch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role }),
      });
      if (res.ok) {
        await fetchMe();
        window.dispatchEvent(new Event("eyvan-auth-changed"));
        if (role === "business_owner" && pathname !== "/business") {
          router.push("/business");
        } else if (role === "admin" && pathname !== "/admin") {
          router.push("/admin");
        } else {
          router.refresh();
        }
      }
    } finally {
      setSwitching(null);
    }
  }

  async function handleLogout() {
    await fetch("/api/auth/me", { method: "DELETE" });
    setUser(null);
    window.dispatchEvent(new Event("eyvan-auth-changed"));
    router.refresh();
  }

  async function requestOtp(e: React.FormEvent) {
    e.preventDefault();
    setOtpError("");
    setOtpLoading(true);
    try {
      const res = await fetch("/api/auth/otp/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mobile: mobileInput }),
      });
      const data = await res.json();
      if (!res.ok) {
        setOtpError(data.error || "خطا در ارسال کد");
      } else {
        setSandboxOtpHint(data.sandboxOtp || "");
        setOtpCode(data.sandboxOtp || "");
        setOtpStep("code");
      }
    } finally {
      setOtpLoading(false);
    }
  }

  async function verifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setOtpError("");
    setOtpLoading(true);
    try {
      const res = await fetch("/api/auth/otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mobile: mobileInput,
          code: otpCode,
          fullName: nameInput,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setOtpError(data.error || "کد نامعتبر است");
      } else {
        setOtpOpen(false);
        setOtpStep("mobile");
        await fetchMe();
        window.dispatchEvent(new Event("eyvan-auth-changed"));
        router.refresh();
      }
    } finally {
      setOtpLoading(false);
    }
  }

  const navItems = [
    { href: "/", label: "ویترین خدمات", icon: Compass },
    { href: "/account", label: "کدهای من (مشتری)", icon: Ticket },
    { href: "/business", label: "پنل کسب‌وکار", icon: Store },
    { href: "/admin", label: "پنل ادمین", icon: ShieldCheck },
    { href: "/docs-viewer", label: "نقشه ذهنی و مستندات", icon: BookOpen },
  ];

  return (
    <>
      <header className="sticky top-0 z-40 px-4 sm:px-6 lg:px-8 pt-3">
        <div className="mx-auto max-w-7xl eyvan-glass-dark rounded-2xl px-4 sm:px-6 py-3 text-white">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Brand Logo */}
            <Link href="/" className="flex items-center gap-3 group">
              <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-teal-400 via-cyan-600 to-amber-500 p-[2px] shadow-lg">
                <div className="h-full w-full rounded-[10px] bg-[#0A2E3A] flex items-center justify-center">
                  {/* Persian Pointed Arch Emblem */}
                  <svg viewBox="0 0 24 24" className="w-6 h-6 text-teal-300" fill="none" stroke="currentColor" strokeWidth="1.8">
                    <path d="M4 21V11C4 6.5 8 3 12 2C16 3 20 6.5 20 11V21" />
                    <path d="M8 21V13C8 10 10 8 12 7C14 8 16 10 16 13V21" />
                    <line x1="2" y1="21" x2="22" y2="21" />
                  </svg>
                </div>
              </div>
              <div>
                <div className="text-lg font-extrabold tracking-tight text-white group-hover:text-amber-300 transition">
                  ایوان تخفیف
                </div>
                <div className="text-[11px] text-teal-200/90">
                  پلتفرم خرید تخفیف خدمات محلی
                </div>
              </div>
            </Link>

            {/* Primary Navigation */}
            <nav className="flex flex-wrap items-center gap-1 sm:gap-1.5">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active =
                  item.href === "/"
                    ? pathname === "/" || pathname.startsWith("/offers")
                    : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs sm:text-sm font-semibold transition ${
                      active
                        ? "bg-teal-500 text-slate-950 shadow-md"
                        : "text-teal-100 hover:bg-white/10"
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>

            {/* Auth + Garden Peek */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPeekGarden((v) => !v)}
                title="تماشای کامل تصویر پس‌زمینه باغ ایرانی"
                className={`flex items-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-medium border transition ${
                  peekGarden
                    ? "bg-amber-500 text-slate-950 border-amber-300 font-bold"
                    : "bg-white/10 text-teal-100 border-white/15 hover:bg-white/20"
                }`}
              >
                {peekGarden ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                <span className="hidden md:inline">
                  {peekGarden ? "بازگشت به محتوا" : "نمای باغ"}
                </span>
              </button>

              {user ? (
                <div className="flex items-center gap-2 bg-white/10 border border-white/15 rounded-xl px-3 py-1.5">
                  <UserCheck className="w-4 h-4 text-teal-300" />
                  <div className="text-xs leading-tight">
                    <div className="font-bold text-white">{user.fullName}</div>
                    <div className="text-[10px] text-amber-300">
                      {user.role === "customer"
                        ? "نقش: مشتری"
                        : user.role === "business_owner"
                        ? `کسب‌وکار: ${user.businessName || "ثبت‌نشده"}`
                        : "نقش: ادمین کل"}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleLogout}
                    title="خروج از حساب"
                    className="p-1 text-rose-300 hover:text-rose-200 transition"
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setOtpStep("mobile");
                    setOtpError("");
                    setOtpOpen(true);
                  }}
                  className="flex items-center gap-1.5 rounded-xl bg-gradient-to-l from-orange-600 to-rose-700 hover:from-orange-500 hover:to-rose-600 text-white px-3.5 py-2 text-xs sm:text-sm font-bold shadow-md transition"
                >
                  <LogIn className="w-4 h-4" />
                  <span>ورود / ثبت‌نام OTP</span>
                </button>
              )}
            </div>
          </div>

          {/* Quick Role Switcher Bar for effortless end-to-end testing */}
          <div className="mt-2.5 pt-2.5 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-teal-200/90 font-medium">
                تغییر سریع نقش برای تست کامل چرخه (بدون نیاز به تایپ رمز):
              </span>
              <button
                type="button"
                disabled={switching !== null}
                onClick={() => handleDemoSwitch("customer")}
                className={`rounded-lg px-2.5 py-1 font-semibold transition border ${
                  user?.role === "customer"
                    ? "bg-emerald-400 text-slate-950 border-emerald-300"
                    : "bg-white/10 text-white border-white/15 hover:bg-white/20"
                }`}
              >
                {switching === "customer" ? "..." : "۱. مشتری (سارا محمدی)"}
              </button>
              <button
                type="button"
                disabled={switching !== null}
                onClick={() => handleDemoSwitch("business_owner")}
                className={`rounded-lg px-2.5 py-1 font-semibold transition border ${
                  user?.role === "business_owner"
                    ? "bg-amber-400 text-slate-950 border-amber-300"
                    : "bg-white/10 text-white border-white/15 hover:bg-white/20"
                }`}
              >
                {switching === "business_owner"
                  ? "..."
                  : "۲. کسب‌وکار (اسپا فیروزه - تأیید کد)"}
              </button>
              <button
                type="button"
                disabled={switching !== null}
                onClick={() => handleDemoSwitch("admin")}
                className={`rounded-lg px-2.5 py-1 font-semibold transition border ${
                  user?.role === "admin"
                    ? "bg-cyan-300 text-slate-950 border-cyan-200"
                    : "bg-white/10 text-white border-white/15 hover:bg-white/20"
                }`}
              >
                {switching === "admin" ? "..." : "۳. ادمین (تأیید و تسویه شبا)"}
              </button>
            </div>

            {user && (
              <button
                type="button"
                onClick={() => {
                  setOtpStep("mobile");
                  setOtpError("");
                  setOtpOpen(true);
                }}
                className="text-teal-300 hover:text-amber-300 underline underline-offset-4"
              >
                ورود با شماره دلخواه (OTP)
              </button>
            )}
          </div>
        </div>
      </header>

      {/* OTP Modal */}
      {otpOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4">
          <div className="eyvan-glass w-full max-w-md rounded-3xl p-6 relative">
            <button
              type="button"
              onClick={() => setOtpOpen(false)}
              className="absolute left-4 top-4 rounded-full p-1.5 text-slate-600 hover:bg-slate-200/70"
            >
              <X className="w-5 h-5" />
            </button>

            <h3 className="text-xl font-extrabold text-[#0B3B49]">
              ورود و ثبت‌نام با رمز یک‌بارمصرف (OTP)
            </h3>
            <p className="mt-1 text-xs text-slate-600">
              اگر قبلاً حساب نداشته‌اید، حساب مشتری به صورت خودکار ساخته می‌شود.
            </p>

            {otpStep === "mobile" ? (
              <form onSubmit={requestOtp} className="mt-5 space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    شماره موبایل
                  </label>
                  <input
                    type="tel"
                    dir="ltr"
                    value={mobileInput}
                    onChange={(e) => setMobileInput(e.target.value)}
                    placeholder="09121112233"
                    className="w-full rounded-xl border border-teal-800/25 bg-white px-4 py-2.5 text-left font-mono text-base focus:border-teal-700 focus:outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    نام و نام خانوادگی (اختیاری برای کاربران جدید)
                  </label>
                  <input
                    type="text"
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                    placeholder="مثلاً علی رضایی"
                    className="w-full rounded-xl border border-teal-800/25 bg-white px-4 py-2.5 text-sm focus:border-teal-700 focus:outline-none"
                  />
                </div>

                {otpError && (
                  <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700">
                    {otpError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={otpLoading}
                  className="w-full rounded-xl bg-[#0E6478] hover:bg-[#0B4F5F] text-white font-bold py-3 text-sm shadow-md transition"
                >
                  {otpLoading ? "در حال ارسال پیامک..." : "دریافت کد تأیید ۶ رقمی"}
                </button>
              </form>
            ) : (
              <form onSubmit={verifyOtp} className="mt-5 space-y-4">
                {sandboxOtpHint && (
                  <div className="rounded-xl bg-emerald-50 border border-emerald-300 p-3 text-xs text-emerald-900 flex items-center gap-2">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                    <div>
                      <div>پیامک آزمایشی ارسال شد! کد یک‌بارمصرف شما:</div>
                      <div className="font-mono text-base font-extrabold tracking-widest mt-0.5">
                        {toPersianDigits(sandboxOtpHint)} ({sandboxOtpHint})
                      </div>
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    کد ۶ رقمی ارسال‌شده به {toPersianDigits(mobileInput)}
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    maxLength={6}
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value)}
                    className="w-full rounded-xl border border-teal-800/25 bg-white px-4 py-2.5 text-center font-mono text-lg tracking-widest focus:border-teal-700 focus:outline-none"
                    required
                  />
                </div>

                {otpError && (
                  <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700">
                    {otpError}
                  </div>
                )}

                <div className="flex gap-2">
                  <button
                    type="submit"
                    disabled={otpLoading}
                    className="flex-1 rounded-xl bg-gradient-to-l from-orange-600 to-rose-700 text-white font-bold py-3 text-sm shadow-md"
                  >
                    {otpLoading ? "در حال بررسی..." : "تأیید و ورود به سایت"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setOtpStep("mobile")}
                    className="rounded-xl border border-slate-300 bg-white px-4 py-3 text-xs font-semibold text-slate-700"
                  >
                    ویرایش شماره
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}
