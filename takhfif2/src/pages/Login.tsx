import { useState } from "react";
import { login } from "../lib/store";
import { glass, go, input } from "../lib/util";

export default function Login({ next }: { next?: string }) {
  const [u, setU] = useState("");
  const [p, setP] = useState("");
  const [err, setErr] = useState("");

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const s = login(u, p);
    if (!s) return setErr("نام کاربری یا رمز عبور اشتباه است.");
    go(next || (s.role === "admin" ? "/admin" : s.role === "business" ? "/business" : "/account"));
  };

  return (
    <main className="grid min-h-screen place-items-center px-5 pt-20">
      <form onSubmit={submit} className={`${glass} w-full max-w-sm space-y-5 p-8`}>
        <h1 className="text-2xl font-bold text-white">ورود</h1>
        <input value={u} onChange={(e) => { setU(e.target.value); setErr(""); }} placeholder="نام کاربری" autoFocus dir="ltr" className={`${input} text-left`} />
        <input value={p} onChange={(e) => { setP(e.target.value); setErr(""); }} type="password" placeholder="رمز عبور" dir="ltr" className={`${input} text-left`} />
        {err && <p className="text-sm text-rose-400">{err}</p>}
        <button className="inline-flex w-full items-center justify-center rounded-lg bg-[#c9a96e] py-3 text-sm font-bold text-[#1a1208] transition hover:bg-[#d4b87e]">
          ورود
        </button>
        <p className="text-center text-xs leading-6 text-white/35" dir="ltr">
          admin / admin · business / business · customer / customer
        </p>
      </form>
    </main>
  );
}
