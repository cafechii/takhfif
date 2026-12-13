import { ArrowLeft, Sparkles } from "lucide-react";
import { go } from "../lib/util";

export default function Home() {
  return (
    <section className="relative flex min-h-screen flex-col">
      {/* Header */}
      <header className="relative z-20 mx-auto flex w-full max-w-7xl items-center justify-between px-6 pt-7 md:px-10">
        <button onClick={() => go("/")} className="flex items-center gap-2.5">
          <span className="grid h-8 w-8 place-items-center rounded-full bg-[#c9a96e] text-[#1a1208]">
            <Sparkles size={15} />
          </span>
          <div className="leading-none">
            <span className="text-[15px] font-bold tracking-[0.25em] text-white/90">تخفیف‌خونه</span>
          </div>
        </button>

        <nav className="hidden items-center gap-10 md:flex">
          {["آفرها", "نحوه کار", "همکاری", "تماس"].map((t) => (
            <button key={t} className="text-[13px] tracking-wide text-white/60 transition hover:text-white">
              {t}
            </button>
          ))}
        </nav>

        <button
          onClick={() => go("/login")}
          className="flex items-center gap-2 text-[13px] text-white/70 transition hover:text-white"
        >
          <span className="inline-block h-1.5 w-1.5 rounded-full bg-[#c9a96e]" />
          ورود
        </button>
      </header>

      {/* Hero content */}
      <div className="relative z-10 flex flex-1 flex-col justify-center px-6 pb-24 md:px-10">
        <div className="mx-auto w-full max-w-7xl">
          <h1 className="max-w-lg text-[clamp(2.8rem,7vw,5.5rem)] font-light leading-[1.1] tracking-tight text-white/90">
            خدمات محلی.
            <br />
            <span className="text-[#c9a96e]">تخفیف واقعی.</span>
          </h1>

          <div className="mt-8 max-w-md space-y-1">
            <p className="text-[14px] leading-relaxed tracking-wide text-white/45">
              پرداخت امن آنلاین، کد یک‌بارمصرف.
            </p>
            <p className="text-[14px] leading-relaxed tracking-wide text-white/45">
              کسب‌وکارهای تأیید‌شده.
            </p>
          </div>

          <button
            onClick={() => go("/login")}
            className="group mt-12 inline-flex items-center gap-4 text-[14px] font-medium tracking-wide text-white/80 transition hover:text-white"
          >
            مشاهده آفرها
            <span className="grid h-10 w-10 place-items-center rounded-full border border-white/25 transition group-hover:border-[#c9a96e] group-hover:bg-[#c9a96e]/10">
              <ArrowLeft size={16} />
            </span>
          </button>
        </div>
      </div>

      {/* Bottom dots / pagination hint */}
      <div className="absolute inset-x-0 bottom-8 z-10 flex justify-center gap-2">
        <span className="h-1.5 w-6 rounded-full bg-white/50" />
        <span className="h-1.5 w-1.5 rounded-full bg-white/20" />
        <span className="h-1.5 w-1.5 rounded-full bg-white/20" />
        <span className="h-1.5 w-1.5 rounded-full bg-white/20" />
      </div>
    </section>
  );
}
