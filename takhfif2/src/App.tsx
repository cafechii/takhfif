import { useEffect } from "react";
import bg from "./assets/bg.jpg";
import { useStore, type Role } from "./lib/store";
import { go, useRoute } from "./lib/util";
import Account from "./pages/Account";
import Admin from "./pages/Admin";
import Business from "./pages/Business";
import Home from "./pages/Home";
import Login from "./pages/Login";
import OfferPage from "./pages/OfferPage";

export default function App() {
  const { pathname, params } = useRoute();
  const { session } = useStore();

  const need: Role | null =
    pathname === "/admin" ? "admin"
    : pathname === "/business" ? "business"
    : pathname === "/account" ? "customer"
    : null;
  const denied = need !== null && session?.role !== need;

  useEffect(() => {
    if (!denied) return;
    if (!session) go(`/login?next=${encodeURIComponent(pathname)}`);
    else go(session.role === "admin" ? "/admin" : session.role === "business" ? "/business" : "/account");
  }, [denied, session, pathname]);

  const isHome = pathname === "/" || pathname === "";

  let page: React.ReactNode = <Home />;
  if (denied) page = null;
  else if (pathname === "/login") page = <Login next={params.get("next") || undefined} />;
  else if (pathname === "/admin") page = <Admin />;
  else if (pathname === "/business") page = <Business />;
  else if (pathname === "/account") page = <Account />;
  else if (pathname.startsWith("/offer/")) page = <OfferPage id={Number(pathname.split("/")[2])} />;

  return (
    <div dir="rtl" className="relative min-h-screen">
      {/* Background image — always visible on home, dimmed on other pages */}
      <div
        aria-hidden
        className="fixed inset-0 -z-20 bg-cover bg-center bg-no-repeat"
        style={{ backgroundImage: `url(${bg})`, backgroundColor: "#0c0c0a" }}
      />
      {/* Dark overlay — heavier on non-home pages */}
      <div
        aria-hidden
        className={`fixed inset-0 -z-10 transition-opacity duration-500 ${
          isHome ? "bg-black/30" : "bg-[#0c0c0a]/85"
        }`}
      />
      {page}
    </div>
  );
}
