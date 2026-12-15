import { useState } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Heart, LayoutDashboard, LogOut, Menu, Search, ShoppingCart, Truck, User } from "lucide-react";
import { useAuth } from "../lib/auth";
import { useCart } from "../lib/cart";
import { useApi } from "../lib/api";

export const Logo = () => (
  <Link to="/" className="flex items-center gap-2 font-extrabold tracking-tight">
    <img src="/icon.svg" alt="" className="h-8 w-8 rounded-lg ring-1 ring-white/20" />
    <span>BARAKA <span className="text-cyan-accent">RWANDA</span></span>
  </Link>
);

export default function Layout() {
  const { t } = useTranslation();
  const { user, can, isStaff, logout } = useAuth();
  const { count } = useCart();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const navigate = useNavigate();
  const store = useApi("/public/store").data;
  const setting = (k) => store?.settings.find((s) => s.key === k)?.value;
  const link = ({ isActive }) => `rounded-lg px-3 py-2 text-sm font-semibold ${isActive ? "bg-white/10 text-cyan-accent" : "text-slate-200 hover:text-white"}`;
  const search = (e) => { e.preventDefault(); navigate(`/shop?q=${encodeURIComponent(q)}`); setOpen(false); };

  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:bg-white focus:p-2">Skip to content</a>
      <header className="sticky top-0 z-30 bg-navy text-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-4 py-3">
          <Logo />
          <form onSubmit={search} role="search" className="order-last flex w-full items-center rounded-lg bg-white md:order-none md:mx-4 md:w-auto md:flex-1">
            <input value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search products" placeholder={t("nav.search")} className="w-full rounded-lg px-3 py-2 text-sm text-navy focus:outline-none" />
            <button aria-label="Search" className="px-3 text-navy"><Search className="h-4 w-4" /></button>
          </form>
          <Link to="/cart" className="relative ml-auto rounded-lg p-2 hover:bg-white/10" aria-label={`${t("nav.cart")}, ${count} items`}>
            <ShoppingCart className="h-5 w-5" />
            {count > 0 && <span className="absolute -right-0.5 -top-0.5 rounded-full bg-cyan-accent px-1.5 text-[10px] font-bold text-navy">{count}</span>}
          </Link>
          <button className="rounded-lg p-2 md:hidden" aria-label="Menu" aria-expanded={open} onClick={() => setOpen(!open)}><Menu className="h-5 w-5" /></button>
        </div>
        <nav onClick={() => setOpen(false)} className={`mx-auto max-w-6xl flex-col gap-1 px-4 pb-2 md:flex md:flex-row md:items-center ${open ? "flex" : "hidden"}`}>
          <NavLink to="/shop" className={link}>{t("nav.shop")}</NavLink>
          <NavLink to="/services" className={link}>{t("nav.services")}</NavLink>
          <NavLink to="/support" className={link}>{t("nav.support")}</NavLink>
          <span className="flex-1" />
          {user ? (
            <>
              <NavLink to="/wishlist" className={link}><Heart className="mr-1 inline h-4 w-4" />{t("nav.wishlist")}</NavLink>
              <NavLink to="/account" className={link}><User className="mr-1 inline h-4 w-4" />{t("nav.account")}</NavLink>
              {can("DELIVERY_EXECUTE") && <NavLink to="/delivery" className={link}><Truck className="mr-1 inline h-4 w-4" />{t("nav.deliveries")}</NavLink>}
              {isStaff && <NavLink to="/admin" className={link}><LayoutDashboard className="mr-1 inline h-4 w-4" />{t("nav.staff")}</NavLink>}
              <button className="rounded-lg px-3 py-2 text-left text-sm font-semibold text-slate-300 hover:text-white" onClick={() => logout().then(() => navigate("/"))}><LogOut className="mr-1 inline h-4 w-4" />{t("nav.signOut")}</button>
            </>
          ) : <NavLink to="/login" className={link}>{t("nav.signIn")}</NavLink>}
        </nav>
      </header>
      <main id="main" className="mx-auto w-full max-w-6xl flex-1 animate-enter px-4 py-5"><Outlet /></main>
      <footer className="mt-8 bg-navy py-8 text-sm text-slate-300">
        <div className="mx-auto grid max-w-6xl gap-4 px-4 sm:grid-cols-3">
          <div><Logo /><p className="mt-2">{setting("business_address")}</p><p>{setting("business_phone")}</p></div>
          <div className="flex flex-col gap-1"><Link to="/shop">Shop electronics</Link><Link to="/services">Digital services</Link><Link to="/support">Warranty and repair status</Link></div>
          <p>BARAKA provides assistance with online services. It is not an official representative of Irembo, RRA, RSSB, RDB, RURA or any government institution.</p>
        </div>
      </footer>
    </div>
  );
}
