import { Plus } from "lucide-react";
import { useState } from "react";
import { Badge, Shell, Stat } from "../components";
import {
  addOffer, categories, cities, finalPrice, setBizStatus, settle, toggleOffer, useStore,
} from "../lib/store";
import { btnDark, date, fa, glass, input, toman } from "../lib/util";
import { cn } from "../utils/cn";

const tabs = ["نمای کلی", "کسب‌وکارها", "آفرها", "تسویه"] as const;

export default function Admin() {
  const [tab, setTab] = useState<(typeof tabs)[number]>("نمای کلی");
  return (
    <Shell title="پنل مدیریت">
      <div className="mb-6 flex flex-wrap gap-2">
        {tabs.map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={cn(
              "rounded-lg border px-4 py-2 text-sm transition",
              tab === t ? "border-[#c9a96e] bg-[#c9a96e] font-bold text-[#1a1208]" : "border-white/10 bg-white/5 text-white/60 hover:bg-white/10"
            )}
          >
            {t}
          </button>
        ))}
      </div>
      {tab === "نمای کلی" && <Overview />}
      {tab === "کسب‌وکارها" && <Businesses />}
      {tab === "آفرها" && <Offers />}
      {tab === "تسویه" && <Settlements />}
    </Shell>
  );
}

function Overview() {
  const s = useStore();
  const sales = s.vouchers.reduce((a, v) => a + v.price, 0);
  const comm = s.vouchers.reduce((a, v) => a + v.commission, 0);
  const pend = s.businesses.filter((b) => b.status === "pending").length;
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="کل فروش" value={toman(sales)} />
        <Stat label="کمیسیون" value={toman(comm)} />
        <Stat label="کدها" value={fa(s.vouchers.length)} />
        <Stat label="در انتظار تأیید" value={fa(pend)} />
      </div>
      <div className={`${glass} mt-6 p-5`}>
        <h2 className="mb-3 text-[14px] font-bold text-white/80">آخرین فروش‌ها</h2>
        <div className="divide-y divide-white/8">
          {s.vouchers.slice(0, 6).map((v) => (
            <div key={v.code} className="flex items-center justify-between gap-3 py-3 text-sm">
              <span className="font-mono text-white/70" dir="ltr">{v.code}</span>
              <span className="hidden flex-1 truncate text-white/40 sm:block">{s.offers.find((o) => o.id === v.offerId)?.title}</span>
              <span className="text-white/35">{date(v.createdAt)}</span>
              <span className="font-bold text-[#c9a96e]">{toman(v.price)}</span>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}

function Businesses() {
  const s = useStore();
  const tone = { approved: "green", pending: "gold", rejected: "red" } as const;
  const label = { approved: "تأییدشده", pending: "در انتظار", rejected: "ردشده" };
  return (
    <div className={`${glass} divide-y divide-white/8`}>
      {s.businesses.map((b) => (
        <div key={b.id} className="flex flex-wrap items-center justify-between gap-3 p-5">
          <div>
            <div className="text-[14px] font-bold text-white/90">{b.name}</div>
            <div className="text-[13px] text-white/40">{b.city} · کمیسیون {fa(b.commission)}٪</div>
          </div>
          <div className="flex items-center gap-2">
            <Badge tone={tone[b.status]}>{label[b.status]}</Badge>
            {b.status !== "approved" && <button onClick={() => setBizStatus(b.id, "approved")} className="rounded-lg bg-[#c9a96e] px-4 py-1.5 text-[13px] font-bold text-[#1a1208]">تأیید</button>}
            {b.status === "pending" && <button onClick={() => setBizStatus(b.id, "rejected")} className={btnDark}>رد</button>}
            {b.status === "approved" && <button onClick={() => setBizStatus(b.id, "pending")} className={btnDark}>تعلیق</button>}
          </div>
        </div>
      ))}
    </div>
  );
}

function Offers() {
  const s = useStore();
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ title: "", businessId: 1, categoryId: 1, city: cities[0], original: "", discount: "20", total: "20" });
  const set = (k: keyof typeof f, v: string | number) => setF({ ...f, [k]: v });
  const valid = f.title.trim() && +f.original > 0 && +f.discount > 0 && +f.discount < 100 && +f.total > 0;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    addOffer({
      title: f.title.trim(), businessId: +f.businessId, categoryId: +f.categoryId, city: f.city,
      description: "توضیحات آفر.", terms: "شرایط استفاده.",
      original: +f.original, discount: +f.discount, total: +f.total, maxPerOrder: 3,
    });
    setOpen(false);
    setF({ ...f, title: "", original: "" });
  };

  return (
    <div className="space-y-4">
      <button onClick={() => setOpen(!open)} className="inline-flex items-center gap-2 rounded-lg bg-[#c9a96e] px-5 py-2.5 text-sm font-bold text-[#1a1208]">
        <Plus size={15} /> آفر جدید
      </button>
      {open && (
        <form onSubmit={submit} className={`${glass} grid gap-3 p-5 md:grid-cols-3`}>
          <input className={`${input} md:col-span-3`} placeholder="عنوان آفر" value={f.title} onChange={(e) => set("title", e.target.value)} />
          <select className={input} value={f.businessId} onChange={(e) => set("businessId", e.target.value)}>
            {s.businesses.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
          <select className={input} value={f.categoryId} onChange={(e) => set("categoryId", e.target.value)}>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <select className={input} value={f.city} onChange={(e) => set("city", e.target.value)}>
            {cities.map((c) => <option key={c}>{c}</option>)}
          </select>
          <input className={input} type="number" placeholder="قیمت اصلی" value={f.original} onChange={(e) => set("original", e.target.value)} />
          <input className={input} type="number" placeholder="درصد تخفیف" value={f.discount} onChange={(e) => set("discount", e.target.value)} />
          <input className={input} type="number" placeholder="ظرفیت" value={f.total} onChange={(e) => set("total", e.target.value)} />
          <button className="rounded-lg bg-[#c9a96e] py-2.5 text-sm font-bold text-[#1a1208] md:col-span-3" disabled={!valid}>ثبت</button>
        </form>
      )}
      <div className={`${glass} divide-y divide-white/8`}>
        {s.offers.map((o) => (
          <div key={o.id} className="flex flex-wrap items-center justify-between gap-3 p-5">
            <div className="min-w-0 flex-1">
              <div className="truncate text-[14px] font-bold text-white/90">{o.title}</div>
              <div className="text-[13px] text-white/40">
                {s.businesses.find((b) => b.id === o.businessId)?.name} · {toman(finalPrice(o))} · {fa(o.sold)}/{fa(o.total)}
              </div>
            </div>
            <button
              onClick={() => toggleOffer(o.id)}
              role="switch"
              aria-checked={o.active}
              className={cn("relative h-6 w-11 rounded-full transition", o.active ? "bg-[#c9a96e]" : "bg-white/15")}
            >
              <span className={cn("absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all", o.active ? "right-0.5" : "right-5")} />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

function Settlements() {
  const s = useStore();
  const rows = s.businesses
    .map((b) => {
      const items = s.vouchers.filter((v) => v.businessId === b.id && v.status === "redeemed" && !v.settled);
      return { b, count: items.length, amount: items.reduce((a, v) => a + v.price - v.commission, 0) };
    })
    .filter((r) => r.count > 0);

  if (!rows.length) return <div className={`${glass} p-10 text-center text-white/50`}>تسویه‌ی معوقه‌ای نیست.</div>;

  return (
    <div className={`${glass} divide-y divide-white/8`}>
      {rows.map(({ b, count, amount }) => (
        <div key={b.id} className="flex flex-wrap items-center justify-between gap-3 p-5">
          <div>
            <div className="text-[14px] font-bold text-white/90">{b.name}</div>
            <div className="text-[13px] text-white/40">{fa(count)} کد</div>
          </div>
          <div className="flex items-center gap-4">
            <span className="font-bold text-[#c9a96e]">{toman(amount)}</span>
            <button onClick={() => settle(b.id)} className="rounded-lg bg-[#c9a96e] px-4 py-1.5 text-[13px] font-bold text-[#1a1208]">تسویه</button>
          </div>
        </div>
      ))}
    </div>
  );
}
