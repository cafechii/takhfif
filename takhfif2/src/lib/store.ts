import { useSyncExternalStore } from "react";

export type Role = "admin" | "business" | "customer";
export type BizStatus = "approved" | "pending" | "rejected";

export interface Category {
  id: number;
  name: string;
}
export interface Business {
  id: number;
  name: string;
  city: string;
  status: BizStatus;
  commission: number;
}
export interface Offer {
  id: number;
  businessId: number;
  categoryId: number;
  city: string;
  title: string;
  description: string;
  terms: string;
  original: number;
  discount: number;
  total: number;
  sold: number;
  maxPerOrder: number;
  active: boolean;
  expiresAt: number;
}
export interface Voucher {
  code: string;
  orderNo: string;
  offerId: number;
  businessId: number;
  owner: string;
  price: number;
  commission: number;
  status: "active" | "redeemed";
  createdAt: number;
  redeemedAt?: number;
  settled: boolean;
}
export interface Session {
  username: string;
  name: string;
  role: Role;
  businessId?: number;
}
interface State {
  businesses: Business[];
  offers: Offer[];
  vouchers: Voucher[];
  session: Session | null;
}

export const categories: Category[] = [
  { id: 1, name: "استخر و حمام سنتی" },
  { id: 2, name: "ماساژ و ریلکس" },
  { id: 3, name: "رستوران" },
  { id: 4, name: "زیبایی و پوست" },
  { id: 5, name: "کافه و گالری" },
  { id: 6, name: "ورزش و تندرستی" },
];
export const cities = ["اصفهان", "تهران", "شیراز", "مشهد", "تبریز"];

const USERS: Record<string, { password: string; session: Session }> = {
  admin: { password: "admin", session: { username: "admin", name: "مدیر سایت", role: "admin" } },
  business: {
    password: "business",
    session: { username: "business", name: "حمام سنتی فیروزه", role: "business", businessId: 1 },
  },
  customer: {
    password: "customer",
    session: { username: "customer", name: "سارا محمدی", role: "customer" },
  },
};

export const finalPrice = (o: Pick<Offer, "original" | "discount">) =>
  Math.round((o.original * (100 - o.discount)) / 100);

const DAY = 86400000;

function seed(): State {
  const now = Date.now();
  const mk = (
    id: number,
    businessId: number,
    categoryId: number,
    city: string,
    title: string,
    description: string,
    terms: string,
    original: number,
    discount: number,
    total: number,
    sold: number,
    maxPerOrder: number,
    days: number
  ): Offer => ({
    id, businessId, categoryId, city, title, description, terms, original, discount,
    total, sold, maxPerOrder, active: true, expiresAt: now + days * DAY,
  });

  const offers: Offer[] = [
    mk(1, 1, 1, "اصفهان", "پکیج VIP استخر، سونا و حمام سنتی",
      "ورودی ۳ ساعته استخر آب گرم، سونای بخار گیاهی، جکوزی و پذیرایی دمنوش زعفران در معماری اصیل کاشی‌کاری.",
      "هماهنگی تلفنی ۲ ساعت قبل • همراه داشتن مایو و کلاه شنا • هر کد برای یک نفر و یک‌بار مصرف است.",
      950000, 40, 45, 14, 4, 30),
    mk(2, 1, 2, "اصفهان", "۶۰ دقیقه ماساژ آروماتراپی با روغن بادام",
      "ماساژ سوئدی-ایرانی در اتاق اختصاصی با شمع، دوش آب گرم و چای سفید برای آرامش کامل.",
      "سانس‌های جدا برای بانوان و آقایان • حضور ۱۵ دقیقه قبل از نوبت • پذیرش فقط با ارائه کد.",
      1400000, 35, 30, 9, 3, 45),
    mk(3, 2, 3, "شیراز", "سینی دونفره ضیافت ایرانی و شربت زعفران",
      "کباب برگ، جوجه زعفرانی، ته‌چین انار، ماست و موسیر و دو لیوان شربت سنتی کنار حوض کاشی‌کاری.",
      "ناهار و شام (۱۲ تا ۲۳) • سرویس و مالیات رایگان • هر کد برای یک سینی دونفره معتبر است.",
      1200000, 30, 60, 22, 4, 30),
    mk(4, 3, 4, "تهران", "فیشیال تخصصی و آبرسانی عمیق پوست",
      "پاکسازی ۷ مرحله‌ای، ماسک طلای کلاژن‌ساز و سرم هیالورونیک توسط اسکین‌کر تراپیست مجرب.",
      "هماهنگی وقت قبلی پس از خرید • بدون هزینه جانبی در محل.",
      1600000, 45, 25, 11, 2, 45),
    mk(5, 5, 5, "اصفهان", "عصرانه دونفره: لاته زعفران و کیک پسته",
      "دو نوشیدنی گرم تخصصی و دو برش کیک خانگی پسته و هل زیر نور پنجره‌های اُرسی.",
      "همه‌روزه ۱۶ تا ۲۲ • حیاط و سالن گالری صنایع دستی.",
      480000, 35, 80, 31, 5, 30),
    mk(6, 6, 6, "مشهد", "۴ جلسه پیلاتس اصلاحی با مربی خصوصی",
      "چهار جلسه ۵۵ دقیقه‌ای پیلاتس و کشش اصلاحی در محیطی آرام، همراه با آنالیز اولیه قامت.",
      "شروع دوره تا ۳۰ روز پس از خرید • مناسب همه سطوح.",
      2200000, 50, 20, 6, 2, 45),
  ];

  const v = (
    code: string, orderNo: string, offerId: number, status: "active" | "redeemed",
    ago: number, settled: boolean
  ): Voucher => {
    const o = offers.find((x) => x.id === offerId)!;
    const price = finalPrice(o);
    const pct = offerId === 3 ? 12 : 15;
    return {
      code, orderNo, offerId, businessId: o.businessId, owner: "customer", price,
      commission: Math.floor((price * pct) / 100), status, createdAt: now - ago * DAY,
      redeemedAt: status === "redeemed" ? now - (ago - 1) * DAY : undefined, settled,
    };
  };

  return {
    businesses: [
      { id: 1, name: "حمام سنتی و اسپا فیروزه", city: "اصفهان", status: "approved", commission: 15 },
      { id: 2, name: "رستوران باغ نارنج", city: "شیراز", status: "approved", commission: 12 },
      { id: 3, name: "سالن زیبایی زرین", city: "تهران", status: "approved", commission: 15 },
      { id: 4, name: "استودیو یوگا مهرگان", city: "تهران", status: "pending", commission: 15 },
      { id: 5, name: "کافه‌گالری اُرسی", city: "اصفهان", status: "approved", commission: 12 },
      { id: 6, name: "استودیو پیلاتس آرامش", city: "مشهد", status: "approved", commission: 15 },
    ],
    offers,
    vouchers: [
      v("TKF-7K3M-9PXA", "ORD-100231", 1, "active", 2, false),
      v("TKF-4HQ2-WE8N", "ORD-100118", 1, "redeemed", 6, false),
      v("TKF-B6RT-3CYD", "ORD-099874", 3, "redeemed", 12, true),
    ],
    session: null,
  };
}

const KEY = "takhfif-state-v2";
function load(): State {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw) as State;
  } catch {
    /* ignore */
  }
  return seed();
}

let state: State = load();
const listeners = new Set<() => void>();
function set(next: State) {
  state = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* ignore */
  }
  listeners.forEach((l) => l());
}
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
export const useStore = () => useSyncExternalStore(subscribe, () => state);

/* ---------- helpers ---------- */
export const remaining = (o: Offer) => o.total - o.sold;
export const bizOf = (s: State, id: number) => s.businesses.find((b) => b.id === id);
export const publicOffers = (s: State) =>
  s.offers.filter((o) => o.active && bizOf(s, o.businessId)?.status === "approved" && o.expiresAt > Date.now());

/* ---------- actions ---------- */
export function login(username: string, password: string): Session | null {
  const u = USERS[username.trim().toLowerCase()];
  if (!u || u.password !== password) return null;
  set({ ...state, session: u.session });
  return u.session;
}
export function logout() {
  set({ ...state, session: null });
}

const ALPHA = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
const rnd = (n: number) =>
  Array.from({ length: n }, () => ALPHA[Math.floor(Math.random() * ALPHA.length)]).join("");

export function buy(offerId: number, qty: number): { ok: boolean; error?: string; codes?: string[] } {
  const s = state;
  if (!s.session || s.session.role !== "customer") return { ok: false, error: "ابتدا با حساب مشتری وارد شوید." };
  const offer = s.offers.find((o) => o.id === offerId);
  const biz = offer && bizOf(s, offer.businessId);
  if (!offer || !biz || !offer.active || biz.status !== "approved") return { ok: false, error: "این آفر فعال نیست." };
  if (qty < 1 || qty > offer.maxPerOrder) return { ok: false, error: `حداکثر ${offer.maxPerOrder} عدد در هر سفارش مجاز است.` };
  if (qty > remaining(offer)) return { ok: false, error: "ظرفیت کافی نیست." };

  const price = finalPrice(offer);
  const orderNo = `ORD-${Date.now().toString().slice(-6)}`;
  const created: Voucher[] = Array.from({ length: qty }, () => ({
    code: `TKF-${rnd(4)}-${rnd(4)}`, orderNo, offerId, businessId: biz.id, owner: s.session!.username,
    price, commission: Math.floor((price * biz.commission) / 100), status: "active" as const,
    createdAt: Date.now(), settled: false,
  }));
  set({
    ...s,
    offers: s.offers.map((o) => (o.id === offerId ? { ...o, sold: o.sold + qty } : o)),
    vouchers: [...created, ...s.vouchers],
  });
  return { ok: true, codes: created.map((c) => c.code) };
}

export function findVoucher(code: string): Voucher | undefined {
  return state.vouchers.find((v) => v.code === code.trim().toUpperCase());
}
export function redeem(code: string) {
  set({
    ...state,
    vouchers: state.vouchers.map((v) =>
      v.code === code && v.status === "active" ? { ...v, status: "redeemed", redeemedAt: Date.now() } : v
    ),
  });
}
export function setBizStatus(id: number, status: BizStatus) {
  set({ ...state, businesses: state.businesses.map((b) => (b.id === id ? { ...b, status } : b)) });
}
export function toggleOffer(id: number) {
  set({ ...state, offers: state.offers.map((o) => (o.id === id ? { ...o, active: !o.active } : o)) });
}
export function settle(businessId: number) {
  set({
    ...state,
    vouchers: state.vouchers.map((v) =>
      v.businessId === businessId && v.status === "redeemed" ? { ...v, settled: true } : v
    ),
  });
}
export function addOffer(o: Omit<Offer, "id" | "sold" | "active" | "expiresAt">) {
  const id = Math.max(0, ...state.offers.map((x) => x.id)) + 1;
  set({ ...state, offers: [...state.offers, { ...o, id, sold: 0, active: true, expiresAt: Date.now() + 30 * DAY }] });
}
