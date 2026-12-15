import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { motion } from "framer-motion";
import { ArrowUp, Bell, ChevronDown, Globe, Heart, Home as HomeIcon, LayoutDashboard, LogOut, Megaphone, Menu, Monitor, Moon, Package, Search, Settings, ShoppingBag, ShoppingCart, Sparkles, Sun, Truck, User, UserCog, BatteryCharging, Flashlight, Headphones, Lightbulb, PlugZap, Radio, SlidersHorizontal, Smartphone } from "lucide-react";
import { useAuth } from "../lib/auth";
import { useCart } from "../lib/cart";
import { useApi } from "../lib/api";
import { useTheme } from "../lib/theme";
import { cn } from "../lib/cn";
import { catalogApi } from "../services";
import { when } from "../lib/format";
import { Avatar, Drawer, Dropdown, Empty } from "./ui";
import SearchBar from "./SearchBar";
import CartDrawer from "./CartDrawer";
import CompareTray from "./CompareTray";
import ScrollProgress from "./ScrollProgress";

export const Logo = ({ light = false, compact = false }) => (
  <Link to="/" className="group flex shrink-0 items-center gap-2.5 font-display font-extrabold tracking-tight" aria-label="BARAKA RWANDA home">
    <img src="/icon.svg" alt="" className="h-9 w-9 rounded-xl ring-1 ring-line transition duration-300 group-hover:-rotate-6 group-hover:scale-105" />
    {!compact && (
      <span className={cn("text-[15px] leading-none tracking-wide sm:text-base", light ? "text-white" : "text-ink")}>
        BARAKA <span className="text-ink-muted">RWANDA</span>
      </span>
    )}
  </Link>
);

const CATEGORY_ICON = {
  Smartphones: Smartphone, Telephones: Smartphone, Radios: Radio, Telecommands: SlidersHorizontal,
  "Solar LED lights": Lightbulb, Torches: Flashlight, "Multi-sockets": PlugZap, "Power banks": BatteryCharging,
  Accessories: Headphones, Headphones: Headphones,
};

export function ThemeToggle({ dark = false }) {
  const { preference, setPreference } = useTheme();
  const order = ["light", "dark", "system"];
  const next = order[(order.indexOf(preference) + 1) % order.length];
  const Icon = preference === "light" ? Sun : preference === "dark" ? Moon : Monitor;
  return (
    <button type="button" className={cn("btn-icon", dark && "hover:bg-elevated")} onClick={() => setPreference(next)}
      aria-label={`Theme: ${preference}. Switch to ${next}`} title={`Theme: ${preference}`}>
      <Icon className="h-[18px] w-[18px]" />
    </button>
  );
}

export function LanguageSwitcher({ dark = false }) {
  const { i18n } = useTranslation();
  const next = i18n.language === "rw" ? "en" : "rw";
  return (
    <button type="button" className={cn("btn-icon gap-1 text-xs font-bold", dark && "w-auto px-2 hover:bg-elevated")}
      onClick={() => i18n.changeLanguage(next)} aria-label={`Change language to ${next === "rw" ? "Kinyarwanda" : "English"}`}>
      <Globe className="h-4 w-4" /><span>{i18n.language === "rw" ? "RW" : "EN"}</span>
    </button>
  );
}

function NavItem({ to, children, end }) {
  return (
    <NavLink to={to} end={end} className={({ isActive }) => cn("group relative flex items-center gap-1.5 whitespace-nowrap px-3 py-2.5 font-display text-sm font-semibold text-ink-muted transition hover:text-ink", isActive && "text-ink")}>
      {({ isActive }) => (<>{children}<span aria-hidden="true" className={cn("absolute inset-x-4 -bottom-[3px] h-[2px] rounded-full bg-ink transition-transform duration-300", isActive ? "scale-x-100" : "scale-x-0 group-hover:scale-x-100")} /> </>)}
    </NavLink>
  );
}

function NotificationsMenu() {
  const { user } = useAuth();
  const q = useApi("/account/notifications", null, { enabled: !!user, staleTime: 30_000 });
  const list = q.data ?? [];
  const unread = list.filter((n) => !n.read).length;
  return (
    <Dropdown trigger={({ toggle, open, id }) => (
      <button type="button" id={id} aria-expanded={open} aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`} onClick={toggle} className="relative rounded-control p-2 text-ink-muted transition hover:bg-elevated hover:text-ink">
        <Bell className="h-[18px] w-[18px]" />
        {unread > 0 && <span className="absolute right-1 top-1 grid h-4 min-w-4 place-items-center rounded-full bg-ink px-1 text-[10px] font-extrabold text-white">{unread}</span>}
      </button>
    )} panelClass="w-80 p-0">
      <div className="flex items-center justify-between border-b border-line px-4 py-3">
        <p className="text-sm font-bold">Notifications</p>
        <Link to="/account?tab=notifications" className="text-xs font-semibold text-brand">View all</Link>
      </div>
      <div className="max-h-80 overflow-y-auto">
        {q.isLoading && <p className="p-4 text-sm text-ink-muted">Loading…</p>}
        {q.isError && <p role="alert" className="p-4 text-sm text-danger">Could not load notifications.</p>}
        {q.isSuccess && list.length === 0 && <div className="p-2"><Empty message="No notifications yet." icon={Bell} /></div>}
        {(list ?? []).slice(0, 6).map((n) => (
          <div key={n.id} className={cn("border-b border-line/60 px-4 py-2.5 text-sm last:border-0", !n.read && "bg-brand/5")}>
            <p className="font-semibold">{n.title}</p>
            <p className="text-xs text-ink-muted">{n.body}</p>
            <p className="mt-0.5 text-2xs text-ink-muted">{when(n.createdAt)}</p>
          </div>
        ))}
      </div>
    </Dropdown>
  );
}

function AccountMenu() {
  const { user, isStaff, can, logout } = useAuth();
  const navigate = useNavigate();
  if (!user) {
    return (
      <div className="hidden items-center gap-1 sm:flex">
        <Link to="/login" className="btn-outline btn-sm">Sign in</Link>
        <Link to="/register" className="btn-accent btn-sm hidden md:inline-flex">Create account</Link>
      </div>
    );
  }
  return (
    <Dropdown trigger={({ toggle, open, id }) => (
      <button type="button" id={id} aria-expanded={open} aria-label="Account menu" onClick={toggle} className="flex items-center gap-2 rounded-control p-1 pr-2 text-ink transition hover:bg-elevated">
        <Avatar name={user.fullName} size="sm" className="bg-elevated text-ink" />
        <span className="hidden max-w-28 truncate text-xs font-semibold xl:block">{user.fullName?.split(" ")[0]}</span>
        <ChevronDown className="hidden h-3.5 w-3.5 text-ink-muted sm:block" />
      </button>
    )} panelClass="w-60">
      <div className="border-b border-line px-3 py-2">
        <p className="truncate text-sm font-bold">{user.fullName}</p>
        <p className="truncate text-xs text-ink-muted">{user.email}</p>
      </div>
      <Link to="/account" className="flex items-center gap-2 rounded-control px-3 py-2 text-sm hover:bg-elevated"><User className="h-4 w-4 text-ink-muted" />My account</Link>
      <Link to="/account?tab=orders" className="flex items-center gap-2 rounded-control px-3 py-2 text-sm hover:bg-elevated"><Package className="h-4 w-4 text-ink-muted" />My orders</Link>
      <Link to="/wishlist" className="flex items-center gap-2 rounded-control px-3 py-2 text-sm hover:bg-elevated"><Heart className="h-4 w-4 text-ink-muted" />Wishlist</Link>
      {can("DELIVERY_EXECUTE") && <Link to="/delivery" className="flex items-center gap-2 rounded-control px-3 py-2 text-sm hover:bg-elevated"><Truck className="h-4 w-4 text-ink-muted" />My deliveries</Link>}
      {isStaff && <Link to="/admin" className="flex items-center gap-2 rounded-control px-3 py-2 text-sm hover:bg-elevated"><LayoutDashboard className="h-4 w-4 text-ink-muted" />Staff dashboard</Link>}
      <button type="button" onClick={() => logout().then(() => navigate("/"))} className="flex w-full items-center gap-2 rounded-control px-3 py-2 text-left text-sm text-danger hover:bg-danger/10"><LogOut className="h-4 w-4" />Sign out</button>
    </Dropdown>
  );
}

function MegaMenu({ onNavigate }) {
  const store = useApi("/public/store", null, { staleTime: 300_000 }).data;
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const close = () => setOpen(false);
  const go = (to) => { close(); onNavigate?.(); navigate(to); };
  return (
    <div className="relative" onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}
      onKeyDown={(e) => { if (e.key === "Escape") setOpen(false); }}>
      <button type="button" aria-expanded={open} aria-haspopup="true" onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-1 px-3 py-2 text-sm font-semibold text-ink-muted transition hover:text-ink">
        Categories <ChevronDown className={cn("h-3.5 w-3.5 transition", open && "rotate-180")} />
      </button>
      {open && (
        <div className="absolute left-0 top-full z-dropdown w-[min(64rem,calc(100vw-2rem))] pt-2 animate-pop">
          <div className="rounded-card border border-line bg-card p-5 text-ink shadow-e3">
            <div className="grid gap-5 lg:grid-cols-[1fr_15rem]">
              <div>
                <p className="mb-3 text-2xs font-bold uppercase tracking-wider text-ink-muted">Shop by category</p>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4">
                  {(store?.categories ?? []).map((c) => (
                    <button key={c.id} type="button" onClick={() => go(`/shop?category=${c.id}`)}
                      className="group flex items-center gap-3 rounded-control border border-transparent p-2 text-left transition hover:border-line hover:bg-elevated">
                      <span className="grid h-10 w-10 place-items-center rounded-control bg-elevated text-ink" aria-hidden="true">{(() => { const Icon = CATEGORY_ICON[c.name] ?? PlugZap; return <Icon className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />; })()}</span>
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-semibold group-hover:underline">{c.name}</span>
                        <span className="block text-2xs text-ink-muted">View products</span>
                      </span>
                    </button>
                  ))}
                </div>
              </div>
              <aside className="rounded-card border border-line bg-elevated p-4 text-ink">
                <Sparkles className="mb-2 h-5 w-5 text-ink-muted" />
                <p className="font-bold">Featured picks</p>
                <p className="mt-1 text-xs text-ink-muted">Hand-picked electronics with warranties.</p>
                <div className="mt-3 flex flex-col gap-1.5 text-sm font-semibold">
                  <Link to="/shop?sort=price_asc" onClick={close} className="hover:underline">Affordable electronics →</Link>
                  <Link to="/promotions" onClick={close} className="hover:underline">Special offers →</Link>
                  <Link to="/shop?sort=newest" onClick={close} className="hover:underline">New arrivals →</Link>
                  <Link to="/services" onClick={close} className="hover:underline">Digital services →</Link>
                </div>
              </aside>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const QUICK = [["Featured", "featured"], ["Affordable", "price_asc"], ["Top rated", "rating"], ["Newest", "newest"]];

function Header() {
  const { t } = useTranslation();
  const { user, can, isStaff, logout } = useAuth();
  const { count, total } = useCart();
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mobileSearch, setMobileSearch] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  useEffect(() => { setMobileOpen(false); setMobileSearch(false); }, [location.pathname, location.search]);

  const mobileLink = ({ isActive }) => cn("flex items-center gap-3 rounded-control px-3 py-2.5 text-sm font-semibold", isActive ? "bg-elevated text-ink" : "text-ink hover:bg-elevated");

  return (
    <header className={cn("glass-dark sticky top-0 z-header border-b border-line text-ink transition-shadow duration-300", scrolled ? "shadow-e2" : "")}>
      <div>
        <div className={cn("page-wrap flex items-center gap-2 transition-all duration-200 sm:gap-3", scrolled ? "py-2" : "py-3")}>
          <button type="button" className="btn-icon text-ink lg:hidden" aria-label="Open menu" onClick={() => setMobileOpen(true)}><Menu className="h-5 w-5" strokeWidth={1.75} /></button>
          <Logo compact={scrolled} />
          <div className="mx-auto hidden w-full max-w-2xl flex-1 md:block">
            <SearchBar />
          </div>
          <div className="ml-auto flex items-center gap-0.5 sm:gap-1">
            <button type="button" className="btn-icon text-ink-muted md:hidden" aria-label="Search products" onClick={() => setMobileSearch(true)}><Search className="h-[18px] w-[18px]" strokeWidth={1.75} /></button>
            <div className="hidden sm:block"><LanguageSwitcher dark /></div>
            <div className="hidden sm:block"><ThemeToggle dark /></div>
            <button type="button" data-cart-target="true" onClick={() => navigate("/cart")} className="relative flex items-center gap-2 rounded-control px-2 py-1.5 transition hover:bg-elevated" aria-label={`Cart, ${count} items`}>
              <span className="relative">
                <ShoppingCart className="h-5 w-5" strokeWidth={1.75} />
                {count > 0 && <span className="absolute -right-2 -top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-ink px-1 text-[10px] font-extrabold text-white shadow" aria-live="polite">{count}</span>}
              </span>
              {count > 0 && <span className="hidden text-xs font-bold lg:inline">RWF {new Intl.NumberFormat("en-RW").format(total)}</span>}
            </button>
            <AccountMenu />
          </div>
        </div>
      </div>

      <div className="hidden border-t border-line bg-card lg:block">
        <div className="page-wrap flex items-center gap-0.5 py-1">
          <NavItem to="/shop" end>{t("nav.shop")}</NavItem>
          <MegaMenu />
          <NavItem to="/services">{t("nav.services")}</NavItem>
          <NavItem to="/promotions">{t("nav.promotions")}</NavItem>
          <NavItem to="/support">{t("nav.support")}</NavItem>
          <span className="flex-1" />
          <NavItem to="/wishlist"><Heart className="h-4 w-4" />{t("nav.wishlist")}</NavItem>
          <NavItem to="/account"><User className="h-4 w-4" />{t("nav.account")}</NavItem>
          {user && <NotificationsMenu />}
          {isStaff && <Link to="/admin" className="ml-1 hidden items-center gap-1.5 rounded-control bg-brand/10 px-3 py-1.5 text-xs font-bold text-brand transition hover:bg-line xl:flex"><LayoutDashboard className="h-3.5 w-3.5" />Staff area</Link>}
          {user ? (
            <button type="button" onClick={() => logout().then(() => navigate("/"))} className="ml-1 rounded-control px-2 py-2 text-xs font-semibold text-ink-muted hover:text-ink" aria-label={t("nav.signOut")}><LogOut className="h-4 w-4" /></button>
          ) : (
            <NavLink to="/login" className="ml-2 rounded-control px-3 py-2 text-sm font-bold text-ink hover:underline">{t("nav.signIn")}</NavLink>
          )}
        </div>
      </div>

      <Drawer open={mobileSearch} onClose={() => setMobileSearch(false)} title="Search" side="right">
        <SearchBar autoFocus variant="overlay" onNavigate={() => setMobileSearch(false)} />
        <div className="mt-4 flex flex-wrap gap-2">
          {QUICK.map(([label, sort]) => <Link key={sort} to={`/shop?sort=${sort}`} className="chip" onClick={() => setMobileSearch(false)}>{label}</Link>)}
        </div>
      </Drawer>

      <Drawer open={mobileOpen} onClose={() => setMobileOpen(false)} title="Menu" side="left">
        <div className="space-y-1">
          <NavLink to="/" end className={mobileLink}><HomeIcon className="h-4 w-4" />Home</NavLink>
          <NavLink to="/shop" className={mobileLink}><ShoppingBag className="h-4 w-4" />Shop all products</NavLink>
          <NavLink to="/services" className={mobileLink}><Sparkles className="h-4 w-4" />Digital services</NavLink>
          <NavLink to="/promotions" className={mobileLink}><Megaphone className="h-4 w-4" />Promotions</NavLink>
          <NavLink to="/support" className={mobileLink}><Settings className="h-4 w-4" />Support</NavLink>
          <div className="my-2 border-t border-line" />
          <NavLink to="/wishlist" className={mobileLink}><Heart className="h-4 w-4" />Wishlist</NavLink>
          <NavLink to="/account" className={mobileLink}><User className="h-4 w-4" />My account</NavLink>
          {user && <NavLink to="/account?tab=notifications" className={mobileLink}><Bell className="h-4 w-4" />Notifications</NavLink>}
          {can("DELIVERY_EXECUTE") && <NavLink to="/delivery" className={mobileLink}><Truck className="h-4 w-4" />My deliveries</NavLink>}
          {isStaff && <NavLink to="/admin" className={mobileLink}><LayoutDashboard className="h-4 w-4" />Staff dashboard</NavLink>}
          {!user && <NavLink to="/login" className={mobileLink}><UserCog className="h-4 w-4" />Sign in</NavLink>}
        </div>
        <div className="mt-4 border-t border-line pt-4">
          <p className="mb-2 text-2xs font-bold uppercase tracking-wide text-ink-muted">Categories</p>
          <MobileCategories />
        </div>
        <div className="mt-4 flex items-center justify-between rounded-control bg-elevated p-2">
          <LanguageSwitcher /><ThemeToggle />
        </div>
      </Drawer>
    </header>
  );
}

function MobileCategories() {
  const store = useApi("/public/store", null, { staleTime: 300_000 }).data;
  return (
    <div className="grid grid-cols-2 gap-1.5">
      {(store?.categories ?? []).map((c) => {
          const Icon = CATEGORY_ICON[c.name] ?? PlugZap;
          return (
            <Link key={c.id} to={`/shop?category=${c.id}`} className="flex items-center gap-1.5 truncate rounded-control px-2 py-1.5 text-sm text-ink-muted hover:bg-elevated hover:text-brand">
              <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" /><span className="truncate">{c.name}</span>
            </Link>
          );
        })}
    </div>
  );
}

function MainFooter() {
  const store = useApi("/public/store", null, { staleTime: 300_000 }).data;
  const setting = (k) => store?.settings?.find((s) => s.key === k)?.value;
  const [email, setEmail] = useState("");
  const [consent, setConsent] = useState(false);
  const [status, setStatus] = useState("");
  const subscribe = async (e) => {
    e.preventDefault();
    if (!email || !consent) { setStatus("Enter your email and tick consent."); return; }
    try {
      await catalogApi.newsletter({ email, consent });
      setStatus("Thank you. You are subscribed."); setEmail("");
    } catch { setStatus("Could not subscribe now. Try again later."); }
  };
  return (
    <footer className="mt-16 border-t border-line bg-white text-ink-muted">
      <div className="page-wrap grid gap-8 py-12 sm:grid-cols-2 lg:grid-cols-[1.3fr_1fr_1fr_1.2fr]">
        <div>
          <Logo />
          <p className="mt-3 max-w-xs text-sm leading-relaxed">Affordable electronics and friendly help with online services, from Huye to all of Rwanda.</p>
          <address className="mt-3 space-y-1 text-sm not-italic">
            {setting("business_address") && <p>{setting("business_address")}</p>}
            {setting("business_phone") && <p><a className="hover:text-ink" href={`tel:${setting("business_phone")}`}>{setting("business_phone")}</a></p>}
          </address>
          <div className="mt-3 flex gap-2">
            {[["Facebook", "https://www.facebook.com"], ["Instagram", "https://www.instagram.com"], ["WhatsApp", "https://wa.me/"], ["X", "https://x.com"]].map(([label, href]) => (
              <a key={label} href={href} target="_blank" rel="noreferrer" aria-label={label} className="grid h-8 w-8 place-items-center rounded-control bg-elevated text-ink text-xs font-bold transition hover:bg-line">{label[0]}</a>
            ))}
          </div>
        </div>
        <nav aria-label="Quick links">
          <h2 className="mb-3 text-2xs font-bold uppercase tracking-wider text-ink">Quick links</h2>
          <ul className="space-y-2 text-sm">
            <li><Link className="hover:text-ink" to="/shop">Shop electronics</Link></li>
            <li><Link className="hover:text-ink" to="/services">Digital services</Link></li>
            <li><Link className="hover:text-ink" to="/promotions">Promotions</Link></li>
            <li><Link className="hover:text-ink" to="/support">Support and repairs</Link></li>
            <li><Link className="hover:text-ink" to="/account">My account</Link></li>
          </ul>
        </nav>
        <nav aria-label="Categories">
          <h2 className="mb-3 text-2xs font-bold uppercase tracking-wider text-ink">Categories</h2>
          <ul className="space-y-2 text-sm">
            {(store?.categories ?? []).slice(0, 7).map((c) => <li key={c.id}><Link className="hover:text-ink" to={`/shop?category=${c.id}`}>{c.name}</Link></li>)}
          </ul>
        </nav>
        <div>
          <h2 className="mb-3 text-2xs font-bold uppercase tracking-wider text-ink">Offers by email</h2>
          <form onSubmit={subscribe} className="space-y-2">
            <label className="sr-only" htmlFor="newsletter-email">Email address</label>
            <input id="newsletter-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" className="input" />
            <label className="flex items-start gap-2 text-xs"><input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 accent-ink" />I agree to receive offers. I can unsubscribe at any time.</label>
            <button type="submit" className="btn-accent btn-sm w-full">Subscribe</button>
            {status && <p role="status" className="text-xs text-ink">{status}</p>}
          </form>
          <div className="mt-4">
            <p className="mb-2 text-2xs font-bold uppercase tracking-wider text-ink">Payments accepted</p>
            <div className="flex flex-wrap gap-1.5 text-2xs">
              {["MTN MoMo", "Airtel Money", "Bank transfer", "Cash on delivery"].map((p) => <span key={p} className="rounded-control border border-line px-2 py-1">{p}</span>)}
            </div>
          </div>
        </div>
      </div>
      <div className="border-t border-line">
        <div className="page-wrap flex flex-col gap-3 py-5 text-xs md:flex-row md:items-center md:justify-between">
          <p>© {new Date().getFullYear()} BARAKA RWANDA. All rights reserved.</p>
          <div className="flex flex-wrap gap-4">
            <Link to="/support#privacy" className="hover:text-ink">Privacy</Link>
            <Link to="/support#terms" className="hover:text-ink">Terms</Link>
            <Link to="/support#delivery" className="hover:text-ink">Delivery</Link>
          </div>
        </div>
        <p className="page-wrap pb-6 text-xs leading-relaxed text-ink-muted">
          BARAKA is a private business. It is not an official government platform and is not an official representative of Irembo, RRA, RSSB, RDB, RURA or any government institution.
        </p>
      </div>
    </footer>
  );
}

function BackToTop() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const onScroll = () => setShow(window.scrollY > 700);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  if (!show) return null;
  return (
    <button type="button" aria-label="Back to top"
      onClick={() => window.scrollTo({ top: 0, behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" })}
      className="float-contact fixed bottom-24 left-5 z-dropdown flex h-11 w-11 items-center justify-center rounded-full border border-line bg-card text-ink shadow-e3 transition hover:bg-elevated active:scale-95 lg:bottom-6">
      <ArrowUp className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
    </button>
  );
}

function MobileBottomNav() {
  const { count } = useCart();
  const { user } = useAuth();
  const item = ({ isActive }) => cn("relative flex flex-1 flex-col items-center gap-0.5 py-2 text-[10px] font-semibold", isActive ? "text-ink" : "text-ink-muted");
  return (
    <nav aria-label="Mobile navigation" className="fixed inset-x-0 bottom-0 z-header border-t border-line bg-card/95 backdrop-blur lg:hidden" style={{ paddingBottom: "env(safe-area-inset-bottom)" }}>
      <div className="flex">
        <NavLink to="/" end className={item}><HomeIcon className="h-5 w-5" />Home</NavLink>
        <NavLink to="/shop" className={item}><ShoppingBag className="h-5 w-5" />Shop</NavLink>
        <NavLink to="/services" className={item}><Sparkles className="h-5 w-5" />Services</NavLink>
                    <NavLink to="/cart" data-cart-target="true" className={item}>
          <span className="relative"><ShoppingCart className="h-5 w-5" strokeWidth={1.75} />{count > 0 && <span className="absolute -right-2.5 -top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-ink px-1 text-[9px] font-bold text-white">{count}</span>}</span>Cart
        </NavLink>
        <NavLink to={user ? "/account" : "/login"} className={item}><User className="h-5 w-5" />{user ? "Account" : "Sign in"}</NavLink>
      </div>
    </nav>
  );
}

export default function Layout() {
  const location = useLocation();
  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main" className="sr-only z-toast rounded-control bg-card px-4 py-2 font-semibold text-ink focus:not-sr-only focus:fixed focus:left-4 focus:top-4">Skip to content</a>
      <ScrollProgress />
      <Header />
      <main id="main" tabIndex={-1} className="page-wrap flex-1 py-6 pb-28 outline-none lg:pb-10">
        <motion.div key={location.pathname} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.22, ease: "easeOut" }}>
          <Outlet />
        </motion.div>
      </main>
      <MainFooter />
      <CartDrawer />
      <CompareTray />
      <MobileBottomNav />
      <BackToTop />
    </div>
  );
}
