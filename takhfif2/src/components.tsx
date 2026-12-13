import { Copy, LogOut, MapPin, Sparkles } from "lucide-react";
import o1 from "./assets/o1.jpg";
import o2 from "./assets/o2.jpg";
import o3 from "./assets/o3.jpg";
import o4 from "./assets/o4.jpg";
import o5 from "./assets/o5.jpg";
import o6 from "./assets/o6.jpg";
import { bizOf, finalPrice, logout, remaining, useStore, type Offer } from "./lib/store";
import { fa, go, toman, useRoute } from "./lib/util";
import { cn } from "./utils/cn";

export const catImage: Record<number, string> = { 1: o1, 2: o2, 3: o3, 4: o4, 5: o5, 6: o6 };

export function scrollToId(id: string) {
  const run = () => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  if (window.location.hash.replace(/^#/, "").split("?")[0] === "/" || window.location.hash === "") run();
  else { go("/"); setTimeout(run, 150); }
}

/* Panel header for dashboards */
export function PanelHeader({ title }: { title: string }) {
  const { session } = useStore();
  const { pathname } = useRoute();
  void pathname;
  return (
    <header className="sticky top-0 z-30 border-b border-white/10 bg-[#141412]/80 backdrop-blur-xl">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-5">
        <div className="flex items-center gap-3">
          <button onClick={() => go("/")} className="flex items-center gap-2">
            <span className="grid h-7 w-7 place-items-center rounded-full bg-[#c9a96e] text-[#1a1208]">
              <Sparkles size={13} />
            </span>
            <span className="text-sm font-bold text-white/80">تخفیف‌خونه</span>
          </button>
          <span className="text-white/20">|</span>
          <span className="text-sm text-white/50">{title}</span>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-sm text-white/50">{session?.name}</span>
          <button
            onClick={() => { logout(); go("/"); }}
            aria-label="خروج"
            className="grid h-9 w-9 place-items-center rounded-lg border border-white/10 text-white/50 transition hover:bg-white/5 hover:text-white"
          >
            <LogOut size={15} />
          </button>
        </div>
      </div>
    </header>
  );
}

export function OfferCard({ offer }: { offer: Offer }) {
  const s = useStore();
  const biz = bizOf(s, offer.businessId);
  const left = remaining(offer);
  return (
    <button
      onClick={() => go(`/offer/${offer.id}`)}
      className="group overflow-hidden rounded-2xl border border-white/10 bg-[#141412]/70 text-right backdrop-blur-xl transition hover:-translate-y-0.5 hover:border-[#c9a96e]/40"
    >
      <div className="relative aspect-[4/3] overflow-hidden">
        <img src={catImage[offer.categoryId]} alt={offer.title} loading="lazy" width={400} height={300} className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
        <span className="absolute right-3 top-3 rounded-lg bg-[#c9a96e] px-2.5 py-1 text-xs font-bold text-[#1a1208]">
          {fa(offer.discount)}٪
        </span>
      </div>
      <div className="flex flex-col gap-2.5 p-4">
        <h3 className="line-clamp-2 min-h-[2.75rem] text-[14px] font-bold leading-[1.6] text-white/90">{offer.title}</h3>
        <p className="flex items-center gap-1.5 text-[13px] text-white/45">
          <MapPin size={12} /> {offer.city} · {biz?.name}
        </p>
        <div className="flex items-end justify-between border-t border-white/8 pt-2.5">
          <div>
            <div className="text-[13px] text-white/35 line-through">{toman(offer.original)}</div>
            <div className="text-[15px] font-bold text-[#c9a96e]">{toman(finalPrice(offer))}</div>
          </div>
          {left <= 10 && <span className="text-[12px] text-white/45">{fa(left)} مانده</span>}
        </div>
      </div>
    </button>
  );
}

export function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-white/10 bg-white/5 p-4">
      <div className="text-[13px] text-white/45">{label}</div>
      <div className="mt-1 text-xl font-bold text-white">{value}</div>
    </div>
  );
}

export function Badge({ tone, children }: { tone: "green" | "gold" | "gray" | "red"; children: React.ReactNode }) {
  const t = {
    green: "bg-emerald-400/15 text-emerald-300",
    gold: "bg-[#c9a96e]/15 text-[#c9a96e]",
    gray: "bg-white/10 text-white/50",
    red: "bg-rose-400/15 text-rose-300",
  }[tone];
  return <span className={cn("rounded-md px-2.5 py-1 text-[12px] font-medium", t)}>{children}</span>;
}

export function Shell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <>
      <PanelHeader title={title} />
      <main className="mx-auto max-w-7xl px-5 pb-20 pt-8">{children}</main>
    </>
  );
}

export function VoucherCode({ code, active }: { code: string; active: boolean }) {
  return (
    <button
      disabled={!active}
      onClick={() => navigator.clipboard?.writeText(code)}
      dir="ltr"
      className="flex w-full items-center justify-between rounded-xl border border-dashed border-[#c9a96e]/40 bg-white/5 px-4 py-2.5 font-mono text-[#c9a96e] disabled:opacity-40"
    >
      {code} <Copy size={13} />
    </button>
  );
}
