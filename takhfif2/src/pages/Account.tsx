import { Badge, Shell, VoucherCode } from "../components";
import { useStore } from "../lib/store";
import { date, glass, go, toman } from "../lib/util";

export default function Account() {
  const s = useStore();
  const mine = s.vouchers.filter((v) => v.owner === s.session?.username);

  return (
    <Shell title="خریدهای من">
      {mine.length === 0 ? (
        <div className={`${glass} p-10 text-center`}>
          <p className="mb-5 text-white/50">هنوز خریدی نداشتی.</p>
          <button onClick={() => go("/")} className="rounded-lg bg-[#c9a96e] px-6 py-2.5 text-sm font-bold text-[#1a1208]">مشاهده آفرها</button>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {mine.map((v) => {
            const offer = s.offers.find((o) => o.id === v.offerId);
            const biz = s.businesses.find((b) => b.id === v.businessId);
            return (
              <div key={v.code} className={`${glass} space-y-3 p-5`}>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-[14px] font-bold leading-6 text-white/90">{offer?.title}</h3>
                    <p className="text-[13px] text-white/40">{biz?.name}</p>
                  </div>
                  {v.status === "active" ? <Badge tone="green">فعال</Badge> : <Badge tone="gray">استفاده شد</Badge>}
                </div>
                <VoucherCode code={v.code} active={v.status === "active"} />
                <div className="flex justify-between text-[13px] text-white/40">
                  <span>{toman(v.price)}</span>
                  <span>{date(v.createdAt)}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Shell>
  );
}
