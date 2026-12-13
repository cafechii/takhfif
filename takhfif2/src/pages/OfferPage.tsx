import { ArrowRight, Check, Copy, Minus, Plus } from "lucide-react";
import { useState } from "react";
import { catImage } from "../components";
import { bizOf, buy, categories, finalPrice, remaining, useStore } from "../lib/store";
import { glass, go, date, fa, toman } from "../lib/util";

export default function OfferPage({ id }: { id: number }) {
  const s = useStore();
  const offer = s.offers.find((o) => o.id === id);
  const biz = offer && bizOf(s, offer.businessId);
  const [qty, setQty] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [codes, setCodes] = useState<string[]>([]);

  if (!offer || !biz) {
    return (
      <main className="grid min-h-screen place-items-center">
        <button onClick={() => go("/")} className="rounded-lg bg-[#c9a96e] px-6 py-3 text-sm font-bold text-[#1a1208]">بازگشت</button>
      </main>
    );
  }

  const left = remaining(offer);
  const max = Math.max(1, Math.min(offer.maxPerOrder, left));
  const price = finalPrice(offer);
  const available = offer.active && biz.status === "approved" && left > 0;

  const pay = () => {
    if (!s.session) return go(`/login?next=${encodeURIComponent(`/offer/${offer.id}`)}`);
    if (s.session.role !== "customer") return setError("با حساب مشتری وارد شوید.");
    setBusy(true); setError("");
    setTimeout(() => {
      const r = buy(offer.id, qty);
      setBusy(false);
      if (r.ok) setCodes(r.codes!); else setError(r.error || "خطا");
    }, 1000);
  };

  return (
    <main className="mx-auto max-w-6xl px-5 pb-20 pt-24">
      <button onClick={() => go("/")} className="mb-5 inline-flex items-center gap-2 text-sm text-white/50 hover:text-white">
        <ArrowRight size={15} /> بازگشت
      </button>
      <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
        <div className="space-y-5">
          <div className="relative overflow-hidden rounded-2xl">
            <img src={catImage[offer.categoryId]} alt={offer.title} className="aspect-[16/9] w-full object-cover" />
            <span className="absolute right-4 top-4 rounded-lg bg-[#c9a96e] px-3 py-1.5 text-sm font-bold text-[#1a1208]">{fa(offer.discount)}٪</span>
          </div>
          <div className={`${glass} space-y-4 p-6`}>
            <div className="text-[13px] text-[#c9a96e]">{categories.find((c) => c.id === offer.categoryId)?.name}</div>
            <h1 className="text-xl font-bold leading-8 text-white/90">{offer.title}</h1>
            <p className="text-[14px] text-white/45">{biz.name} · {offer.city}</p>
            <p className="text-[14px] leading-7 text-white/70">{offer.description}</p>
            <div className="rounded-xl bg-white/5 p-4">
              <h3 className="mb-2 text-[13px] font-bold text-white/70">شرایط استفاده</h3>
              <p className="text-[13px] leading-7 text-white/50">{offer.terms}</p>
              <p className="mt-2 text-[12px] text-white/35">مهلت: {date(offer.expiresAt)}</p>
            </div>
          </div>
        </div>
        <aside className="lg:sticky lg:top-20 lg:self-start">
          <div className={`${glass} space-y-5 p-6`}>
            {codes.length ? (
              <div className="space-y-4 text-center">
                <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-emerald-400/15 text-emerald-300"><Check size={24} /></span>
                <h2 className="font-bold text-white">پرداخت موفق</h2>
                <div className="space-y-2">
                  {codes.map((c) => (
                    <button key={c} onClick={() => navigator.clipboard?.writeText(c)} className="flex w-full items-center justify-between rounded-xl border border-dashed border-[#c9a96e]/40 bg-white/5 px-4 py-2.5 font-mono text-[#c9a96e]" dir="ltr">
                      {c} <Copy size={13} />
                    </button>
                  ))}
                </div>
                <button onClick={() => go("/account")} className="w-full rounded-lg bg-[#c9a96e] py-2.5 text-sm font-bold text-[#1a1208]">کدهای من</button>
              </div>
            ) : (
              <>
                <div>
                  <div className="text-[13px] text-white/35 line-through">{toman(offer.original)}</div>
                  <div className="text-2xl font-bold text-[#c9a96e]">{toman(price)}</div>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[14px] text-white/50">تعداد</span>
                  <div className="flex items-center gap-3 rounded-lg border border-white/15 bg-white/5 p-1">
                    <button onClick={() => setQty(Math.max(1, qty - 1))} className="grid h-8 w-8 place-items-center rounded hover:bg-white/10"><Minus size={14} /></button>
                    <span className="w-5 text-center font-bold">{fa(qty)}</span>
                    <button onClick={() => setQty(Math.min(max, qty + 1))} className="grid h-8 w-8 place-items-center rounded hover:bg-white/10"><Plus size={14} /></button>
                  </div>
                </div>
                <div className="flex items-center justify-between border-t border-white/8 pt-4">
                  <span className="text-[14px] text-white/50">مبلغ پرداخت</span>
                  <span className="font-bold text-white">{toman(price * qty)}</span>
                </div>
                {error && <p className="text-sm text-rose-400">{error}</p>}
                <button onClick={pay} disabled={!available || busy} className="w-full rounded-lg bg-[#c9a96e] py-3 text-sm font-bold text-[#1a1208] disabled:opacity-40">
                  {busy ? "در حال انتقال…" : available ? "پرداخت و دریافت کد" : "ظرفیت تکمیل"}
                </button>
                <p className="text-center text-[12px] text-white/35">{fa(left)} مانده</p>
              </>
            )}
          </div>
        </aside>
      </div>
    </main>
  );
}
