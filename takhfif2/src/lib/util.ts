import { useEffect, useState } from "react";

const FA = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];
export const fa = (n: number | string) => String(n).replace(/\d/g, (d) => FA[+d]);
export const toman = (n: number) => {
  const formatted = Math.round(n).toLocaleString("en-US").replace(/,/g, "٬");
  return `${fa(formatted)} تومان`;
};
export const date = (t: number) =>
  new Intl.DateTimeFormat("fa-IR-u-ca-persian", { year: "numeric", month: "long", day: "numeric" }).format(t);

/* hash router */
const read = () => window.location.hash.replace(/^#/, "") || "/";
export function useRoute() {
  const [path, setPath] = useState(read);
  useEffect(() => {
    const h = () => { setPath(read()); window.scrollTo(0, 0); };
    window.addEventListener("hashchange", h);
    return () => window.removeEventListener("hashchange", h);
  }, []);
  const [pathname, query = ""] = path.split("?");
  return { pathname, params: new URLSearchParams(query) };
}
export const go = (path: string) => { window.location.hash = path; };

/* shared styles */
const gold = "#c9a96e";
export const btnGold = `inline-flex items-center justify-center gap-2 rounded-lg bg-[${gold}] px-6 py-3 text-sm font-bold text-[#1a1208] transition hover:bg-[#d4b87e] disabled:opacity-40 disabled:cursor-not-allowed`;
export const btnDark = `inline-flex items-center justify-center gap-2 rounded-lg bg-white/10 border border-white/10 px-5 py-2.5 text-sm text-white transition hover:bg-white/15 disabled:opacity-40`;
export const btnGhost = `inline-flex items-center justify-center gap-2 rounded-lg border border-white/15 bg-transparent px-5 py-2.5 text-sm text-white/70 transition hover:bg-white/5`;
export const input = `w-full rounded-lg border border-white/15 bg-white/5 px-4 py-3 text-sm text-white placeholder-white/35 outline-none transition focus:border-[${gold}]/60`;
export const glass = "rounded-2xl border border-white/10 bg-[#141412]/70 backdrop-blur-xl";
