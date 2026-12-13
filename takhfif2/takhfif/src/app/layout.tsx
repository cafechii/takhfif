import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Vazirmatn } from "next/font/google";
import "./globals.css";
import SiteHeader from "@/components/SiteHeader";

const vazirmatn = Vazirmatn({
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "ایوان تخفیف | پلتفرم خرید آنلاین خدمات محلی با تخفیف ویژه",
  description:
    "جستجو و خرید آنلاین خدمات استخر، سالن ماساژ، زیبایی، رستوران و تفریحات با درصد تخفیف مشخص، کد یک‌بارمصرف و تسویه شفاف با کسب‌وکارها.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fa" dir="rtl" className={vazirmatn.className}>
      <body className="antialiased selection:bg-teal-700 selection:text-white">
        {/* Fixed Immersive Persian Garden Archway & Turquoise Pool Background */}
        <div
          aria-hidden="true"
          className="fixed inset-0 -z-20 bg-cover bg-center bg-no-repeat scale-[1.01]"
          style={{
            backgroundImage: "url('/images/persian-garden-bg.jpg')",
          }}
        />
        {/* Subtle atmospheric overlay keeping both garden colors & foreground contrast crisp */}
        <div
          aria-hidden="true"
          className="fixed inset-0 -z-10 bg-gradient-to-b from-[#07222B]/50 via-[#0C3542]/28 to-[#07222B]/62"
        />

        <SiteHeader />

        <main className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-6 pb-16">
          {children}
        </main>

        <footer className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pb-10">
          <div className="eyvan-glass-dark rounded-2xl px-6 py-5 text-teal-50/90 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm">
            <div className="flex items-center gap-3">
              <span className="inline-block h-3 w-3 rounded-full bg-amber-400" />
              <p>
                <strong className="text-white font-bold">پلتفرم ایوان تخفیف</strong> — پرداخت امن پیش از مراجعه، حذف اصطکاک مالی مشتری و کسب‌وکار، تسویه خودکار پس از کسر کمیسیون.
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-teal-200">
              <span>واحد پول: تومان</span>
              <span>•</span>
              <span>کدهای یک‌بارمصرف اتمیک</span>
              <span>•</span>
              <span>لایه انتزاعی درگاه پرداخت</span>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
