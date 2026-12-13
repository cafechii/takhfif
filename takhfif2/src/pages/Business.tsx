import { useState } from "react";
import { Badge, Shell, Stat } from "../components";
import { findVoucher, redeem, useStore, type Voucher } from "../lib/store";
import { date, fa, glass, input, toman } from "../lib/util";

export default function Business() {
  const s = useStore();
  const biz = s.businesses.find((b) => b.id === s.session?.businessId);
  const [code, setCode] = useState("");
  const [found, setFound] = useState<Voucher | null | undefined>(undefined);

  if (!biz) return null;
  const mine = s.vouchers.filter((v) => v.businessId === biz.id);
  const redeemed = mine.filter((v) => v.status === "redeemed");
  const net = (v: Voucher) => v.price - v.commission;
  const pending = redeemed.filter((v) => !v.settled).reduce((a, v) => a + net(v), 0);
  const paid = redeemed.filter((v) => v.settled).reduce((a, v) => a + net(v), 0);

  const check = (e: React.FormEvent) => {
    e.preventDefault();
    const v = findVoucher(code);
    setFound(v && v.businessId === biz.id ? v : null);
  };
  const current = found ? s.vouchers.find((v) => v.code === found.code) : found;

  return (
    <Shell title={biz.name}>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="کدهای فروخته‌شده" value={fa(mine.length)} />
        <Stat label="استفاده‌شده" value={fa(redeemed.length)} />
        <Stat label="در انتظار تسویه" value={toman(pending)} />
        <Stat label="تسویه‌شده" value={toman(paid)} />
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[360px_1fr]">
        <form onSubmit={check} className={`${glass} space-y-4 p-5`}>
          <h2 className="text-[14px] font-bold text-white/80">بررسی کد مشتری</h2>
          <input value={code} onChange={(e) => { setCode(e.target.value); setFound(undefined); }} placeholder="TKF-XXXX-XXXX" dir="ltr" className={`${input} text-left font-mono`} />
          <button className="w-full rounded-lg bg-[#c9a96e] py-2.5 text-sm font-bold text-[#1a1208]" disabled={code.trim().length < 6}>بررسی</button>
          {current === null && <p className="text-sm text-rose-400">کد معتبر نیست.</p>}
          {current && (
            <div className="space-y-2 rounded-xl bg-white/5 p-4 text-sm">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[#c9a96e]">{current.code}</span>
                {current.status === "active" ? <Badge tone="green">معتبر</Badge> : <Badge tone="gray">استفاده شده</Badge>}
              </div>
              <p className="text-white/60">{s.offers.find((o) => o.id === current.offerId)?.title}</p>
              <p className="text-white/40">سهم شما: {toman(net(current))}</p>
              {current.status === "active" && (
                <button type="button" onClick={() => redeem(current.code)} className="w-full rounded-lg bg-[#c9a96e] py-2.5 text-sm font-bold text-[#1a1208]">
                  تأیید و ابطال
                </button>
              )}
            </div>
          )}
        </form>

        <div className={`${glass} p-5`}>
          <h2 className="mb-4 text-[14px] font-bold text-white/80">آخرین کدها</h2>
          {mine.length === 0 ? (
            <p className="text-sm text-white/40">هنوز فروشی ثبت نشده.</p>
          ) : (
            <div className="divide-y divide-white/8">
              {mine.slice(0, 8).map((v) => (
                <div key={v.code} className="flex items-center justify-between gap-3 py-3 text-sm">
                  <span className="font-mono text-white/70" dir="ltr">{v.code}</span>
                  <span className="hidden text-white/35 sm:block">{date(v.createdAt)}</span>
                  {v.status === "active" ? <Badge tone="green">فعال</Badge> : v.settled ? <Badge tone="gold">تسویه شد</Badge> : <Badge tone="gray">استفاده شد</Badge>}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Shell>
  );
}
