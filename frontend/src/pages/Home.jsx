import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight, BadgeCheck, Building2, Cog, FileText, Flashlight, Landmark, Lightbulb, MessageCircle, Phone,
  PlugZap, BatteryCharging, Radio, Receipt, Search, ShieldCheck, SlidersHorizontal, Smartphone, Truck, Wallet} from "lucide-react";
import { useApi } from "../lib/api";
import { money } from "../lib/format";
import { cn } from "../lib/cn";
import { searchHistory, useSearchHistory } from "../lib/client";
import ProductCard, { addToCart } from "../components/ProductCard";
import { ProductImage } from "../components/ProductImage";
import HeroSlideshow from "../components/HeroSlideshow";
import SmartImage from "../components/SmartImage";
import { AnimatedCounter, Reveal, Stagger, StaggerItem } from "../components/Reveal";
import { TestimonialsSection, FaqSection } from "../components/HomeSections";
import { SERVICE_IMAGES } from "../data/images";
import TiltCard from "../components/TiltCard";
import FlipCard from "../components/FlipCard";

/* Kept electronics only — icons and labels for the category chips. */
const CATEGORY_META = {
  smartphones: { icon: Smartphone, label: "Telephones" },
  radios: { icon: Radio, label: "Radios" },
  telecommands: { icon: SlidersHorizontal, label: "Telecommands" },
  "solar-led-lights": { icon: Lightbulb, label: "Solar lights" },
  torches: { icon: Flashlight, label: "Torches" },
  "multi-sockets": { icon: PlugZap, label: "Multi-sockets" },
  "power-banks": { icon: BatteryCharging, label: "Power banks" },
};

/* The seven services. Kept in sync with the database; easy to extend. */
const SERVICES = [
  { key: "irembo", name: "Irembo", title: "Irembo", desc: "Online applications help.", icon: FileText, match: ["irembo", "application", "passport"] },
  { key: "rra", name: "RRA", title: "RRA", desc: "Declaration and payment.", icon: Receipt, match: ["rra", "tax", "declaration", "tin", "payment"] },
  { key: "rdb", name: "RDB", title: "RDB", desc: "Business registration and more.", icon: Building2, match: ["rdb", "business", "registration", "company"] },
  { key: "rssb", name: "RSSB", title: "RSSB", desc: "Social security help.", icon: ShieldCheck, match: ["rssb", "insurance", "health", "pension", "mutuelle"] },
  { key: "rura", name: "RURA", title: "RURA", desc: "Motorcycle authorisation and more.", icon: Cog, match: ["rura", "moto", "motorcycle", "transport", "authorisation"] },
  { key: "bank", name: "Bank Agent", title: "Bank Agent", desc: "BK, BPR, Equity, I&M and others.", icon: Landmark, match: ["bank", "bk", "bpr", "equity", "account"] },
  { key: "momo", name: "Mobile Money", title: "Mobile Money", desc: "Mobile Money help.", icon: Wallet, match: ["mobile money", "momo", "airtel money"] },
];

const TRUST = [
  { icon: Truck, title: "Fast delivery", text: "Across Rwanda, at checkout." },
  { icon: ShieldCheck, title: "Secure payment", text: "Pay by card, Mobile Money or on delivery." },
  { icon: BadgeCheck, title: "Genuine products", text: "Checked stock from trusted suppliers." },
  { icon: FileText, title: "Seven services", text: "Irembo, RRA, RDB, RSSB, RURA, banks and Mobile Money." },
];

/* Quick service finder: label, words that match, and the service it guides to. */
const FINDER = [
  { label: "Irembo application", match: ["irembo", "application", "passport"], service: "Irembo" },
  { label: "Pay tax (RRA)", match: ["rra", "tax", "declaration", "tin"], service: "RRA" },
  { label: "Register a business (RDB)", match: ["rdb", "business", "company"], service: "RDB" },
  { label: "RSSB help", match: ["rssb", "insurance", "health", "pension"], service: "RSSB" },
  { label: "Motorcycle authorisation (RURA)", match: ["rura", "moto", "motorcycle"], service: "RURA" },
  { label: "Bank service", match: ["bank", "bk", "bpr", "equity"], service: "Bank Agent" },
  { label: "Mobile Money help", match: ["mobile money", "momo", "airtel money"], service: "Mobile Money" },
  { label: "I am not sure", match: [], service: null },
];

function Eyebrow({ children }) {
  return <p className="eyebrow">{children}</p>;
}

export default function Home() {
  const navigate = useNavigate();
  const storeQ = useApi("/public/store");
  const store = storeQ.data || {};
  const settings = useMemo(() => Object.fromEntries((store.settings || []).map((s) => [s.key, s.value])), [store.settings]);
  const phone = settings.business_phone || "";
  const featured = useMemo(() => (store.featured || []).slice(0, 6), [store.featured]);
  const promotions = store.promotions || [];
  const sitewideOffer = promotions.find((p) => p.scope === "SITEWIDE");
  const stats = store.stats || {};
  const productsTotal = storeQ.isSuccess ? (store.productsTotal ?? catalogueCountFallback(store)) : 0;

  const [chip, setChip] = useState("All");
  const [query, setQuery] = useState("");
  const [suggestOpen, setSuggestOpen] = useState(false);
  const [activeSuggest, setActiveSuggest] = useState(-1);
  const [pick, setPick] = useState("");
  const [guide, setGuide] = useState(null);
  const [toast, setToast] = useState("");
  const [failedProducts] = useState(false);
  const recentSearches = useSearchHistory();

  /* Live search suggestions and the wider catalogue for chips, from the real API. */
  const searchQ = useApi("/products", { q: query.trim(), size: 6 }, { enabled: query.trim().length >= 2, staleTime: 30_000 });
  const catalogueQ = useApi("/products", { size: 24 }, { staleTime: 60_000 });
  const catalogue = catalogueQ.data?.items || [];

  const suggestions = searchQ.data?.items || [];

  /* Category chips: only kept categories present in the store data. */
  const chips = useMemo(() => {
    const cats = (store.categories || []).filter((c) => CATEGORY_META[c.slug]);
    const list = cats.length ? cats : Object.keys(CATEGORY_META).map((slug) => ({ slug, name: CATEGORY_META[slug].label }));
    return ["All", ...list.map((c) => c.slug)];
  }, [store.categories]);

  const shown = useMemo(() => {
    if (chip === "All") return featured;
    const cat = (store.categories || []).find((c) => c.slug === chip);
    const inCat = catalogue.filter((p) => (cat && (p.categoryId === cat.id || p.category === cat.name)) || p.categorySlug === chip);
    return inCat.length ? inCat.slice(0, 6) : featured.filter((p) => p.categorySlug === chip || p.category === (cat?.name));
  }, [chip, featured, catalogue, store.categories]);

  useEffect(() => setActiveSuggest(-1), [query]);

  /* Quick service finder: pick a need, we guide to the right service. */
  const onPick = (option) => {
    setPick(option.label);
    const words = option.label.toLowerCase();
    const found = SERVICES.find((s) => s.match.some((m) => words.includes(m)));
    setGuide(option.service ? (SERVICES.find((s) => s.name === option.service) || found || null) : null);
  };

  const quickAdd = (p) => {
    if (addToCart(p)) { setToast(`Added to cart: ${p.name}`); window.setTimeout(() => setToast(""), 2600); }
  };

  const submitSearch = (term) => {
    const t = (term ?? query).trim();
    if (!t) return;
    searchHistory.add(t);
    setSuggestOpen(false);
    navigate(`/shop?q=${encodeURIComponent(t)}`);
  };

  const waLink = phone ? `https://wa.me/${phone.replace(/[^0-9]/g, "")}` : "";

  return (
    <div>
      {/* ---------- Hero slideshow ---------- */}
      <HeroSlideshow />
      {sitewideOffer && <p className="mt-3 text-center text-sm font-semibold">Special offer applied automatically at checkout.</p>}

      {/* Live product search with suggestions and recent searches */}
      <Reveal className="relative mx-auto mt-6 max-w-xl text-left">
        <label className="sr-only" htmlFor="home-search">Search products</label>
        <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-ink-muted" strokeWidth={1.75} aria-hidden="true" />
        <input id="home-search" value={query} autoComplete="off"
          onChange={(e) => { setQuery(e.target.value); setSuggestOpen(true); }}
          onFocus={() => setSuggestOpen(true)}
          onBlur={() => window.setTimeout(() => setSuggestOpen(false), 150)}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") { e.preventDefault(); if (suggestions.length) setActiveSuggest((i) => (i + 1) % suggestions.length); }
            else if (e.key === "ArrowUp") { e.preventDefault(); if (suggestions.length) setActiveSuggest((i) => (i <= 0 ? suggestions.length - 1 : i - 1)); }
            else if (e.key === "Escape") setSuggestOpen(false);
            else if (e.key === "Enter") {
              if (activeSuggest >= 0 && suggestions[activeSuggest]) { const p = suggestions[activeSuggest]; searchHistory.add(p.name); setSuggestOpen(false); navigate(`/product/${p.id}`); }
              else submitSearch();
            }
          }}
          placeholder="Search phones, radios, power banks…"
          className="w-full rounded-full border border-line bg-card py-3.5 pl-12 pr-4 text-base shadow-e1 outline-none focus:border-ink" />
        {suggestOpen && (
          <div className="absolute inset-x-0 top-full z-dropdown mt-2 overflow-hidden rounded-card border border-line bg-card shadow-e3">
            {query.trim().length < 2 && recentSearches.length > 0 && (
              <div className="px-4 py-3">
                <p className="text-2xs font-bold uppercase tracking-wide text-ink-muted">Recent searches</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {recentSearches.map((term) => (
                    <button key={term} type="button" onMouseDown={() => submitSearch(term)} className="chip hover:border-ink">{term}</button>
                  ))}
                </div>
              </div>
            )}
            {query.trim().length >= 2 && searchQ.isLoading && <p className="px-4 py-3 text-sm text-ink-muted">Searching…</p>}
            {query.trim().length >= 2 && !searchQ.isLoading && suggestions.length === 0 && searchQ.isSuccess && (
              <p className="px-4 py-3 text-sm text-ink-muted">No matches. Try “phone”, “radio” or “power bank”.</p>
            )}
            {query.trim().length >= 2 && suggestions.map((p, i) => (
              <button key={p.id} type="button" onMouseDown={() => { searchHistory.add(p.name); navigate(`/product/${p.id}`); }}
                onMouseEnter={() => setActiveSuggest(i)}
                className={cn("flex w-full items-center gap-3 px-4 py-3 text-left", i === activeSuggest ? "bg-elevated" : "hover:bg-elevated")}>
                <ProductImage product={p} className="h-10 w-10 shrink-0 rounded-control" />
                <span className="flex-1 truncate text-sm font-medium">{p.name}</span>
                <span className="text-sm text-ink-muted">{money(p.price)}</span>
              </button>
            ))}
            {query.trim().length >= 2 && (
              <button type="button" onMouseDown={() => submitSearch()} className="block w-full border-t border-line px-4 py-2.5 text-left text-sm font-semibold hover:bg-elevated">See all results for “{query.trim()}”</button>
            )}
          </div>
        )}
      </Reveal>

      {/* ---------- Stats (counts animate in once; hidden until real counts exist) ---------- */}
      {(Number(stats.customers || 0) > 0 || Number(stats.servicesDone || 0) > 0 || Number(productsTotal || 0) > 0) && (
      <section aria-label="Baraka in numbers" className="mt-8">
        <Stagger className="grid grid-cols-3 gap-3">
          <StaggerItem className="card-flat py-4 text-center">
            <p className="font-display text-xl font-extrabold sm:text-2xl"><AnimatedCounter value={Number(stats.customers || 0)} suffix="+" /></p>
            <p className="mt-1 text-2xs font-semibold uppercase tracking-wide text-ink-muted sm:text-xs">Customers served</p>
          </StaggerItem>
          <StaggerItem className="card-flat py-4 text-center">
            <p className="font-display text-xl font-extrabold sm:text-2xl"><AnimatedCounter value={Number(stats.servicesDone || 0)} suffix="+" /></p>
            <p className="mt-1 text-2xs font-semibold uppercase tracking-wide text-ink-muted sm:text-xs">Services done</p>
          </StaggerItem>
          <StaggerItem className="card-flat py-4 text-center">
            <p className="font-display text-xl font-extrabold sm:text-2xl"><AnimatedCounter value={Number(productsTotal || 0)} suffix="+" /></p>
            <p className="mt-1 text-2xs font-semibold uppercase tracking-wide text-ink-muted sm:text-xs">Products</p>
          </StaggerItem>
        </Stagger>
      </section>
      )}

      {/* ---------- Services ---------- */}
      <section id="services" className="scroll-mt-28 mt-14" aria-labelledby="services-heading">
        <Reveal>
          <Eyebrow>Services</Eyebrow>
          <h2 id="services-heading" className="h2">Help with the paperwork, without fixed prices</h2>
          <p className="max-w-xl text-sm text-ink-muted">Price depends on the service you need. Send a request and we confirm the price before any work starts.</p>
        </Reveal>

        {/* Quick service finder with icons, guides to the right request form */}
        <Reveal className="card-flat mt-6 bg-elevated">
          <p className="text-sm font-bold">What do you need?</p>
          <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Quick service finder">
            {FINDER.map((o) => {
              const svc = o.service ? SERVICES.find((s) => s.name === o.service) : null;
              const Icon = svc?.icon;
              return (
                <button key={o.label} type="button" onClick={() => onPick(o)} aria-pressed={pick === o.label}
                  className={cn("inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-sm font-medium transition active:scale-95", pick === o.label ? "border-ink bg-ink text-white" : "border-line bg-card hover:border-ink-muted")}>
                  {Icon && <Icon className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />}
                  {o.label}
                </button>
              );
            })}
          </div>
          <AnimatePresence initial={false}>
            {pick && (
              <motion.p
                key={pick}
                role="status"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.25 }}
                className="mt-4 text-sm"
              >
                {guide ? <>You need <strong>{guide.name}</strong> — {guide.desc} <Link to="/services" className="font-semibold underline">Request it here</Link>.</> : <>No problem. <Link to="/services" className="font-semibold underline">Tell us what you need</Link> and we will guide you.</>}
              </motion.p>
            )}
          </AnimatePresence>
        </Reveal>

        <Stagger className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {SERVICES.map((s) => {
            const Icon = s.icon;
            const img = SERVICE_IMAGES[s.name] || SERVICE_IMAGES.Irembo;
            return (
              <StaggerItem key={s.key}>
                <TiltCard max={8} className="rounded-card">
                  <article className="group flex h-full flex-col overflow-hidden rounded-card border border-line bg-card shadow-depth1 transition-shadow duration-300 hover:shadow-depth3">
                    <SmartImage src={img.image} fallback={img.fallback} alt={img.alt} className="aspect-[16/9] w-full" imgClassName="transition duration-500 group-hover:scale-105" />
                    <div className="flex flex-1 flex-col p-5">
                      <div className="flex h-11 w-11 items-center justify-center rounded-full bg-elevated text-ink transition-transform duration-300 group-hover:-translate-y-0.5"><Icon className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" /></div>
                      <h3 className="mt-4 font-display text-base font-bold">{s.title}</h3>
                      <p className="mt-1 text-sm text-ink-muted">{s.desc}</p>
                      <p className="mt-2 text-xs font-medium text-ink-muted">Price depends on the service you need</p>
                      <Link to="/services" className="btn-outline btn-sm mt-4 self-start">Request service</Link>
                    </div>
                  </article>
                </TiltCard>
              </StaggerItem>
            );
          })}
        </Stagger>
      </section>

      {/* ---------- Featured products ---------- */}
      <section className="section" aria-labelledby="featured-heading">
        <Reveal>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div><Eyebrow>Shop</Eyebrow><h2 id="featured-heading" className="h2">Featured products</h2><p className="text-sm text-ink-muted">A short selection. Use the chips to filter quickly.</p></div>
            <Link to="/shop" className="btn-ghost btn-sm">View all products <ArrowRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" /></Link>
          </div>

          {/* Category chips for quick filtering */}
          <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="Filter featured products by category">
            {chips.map((slug) => {
              const meta = CATEGORY_META[slug]; const Icon = meta?.icon; const label = slug === "All" ? "All" : (meta?.label || slug);
              return (
                <button key={slug} type="button" onClick={() => setChip(slug)} aria-pressed={chip === slug}
                  className={cn("inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-sm font-medium transition active:scale-95", chip === slug ? "border-ink bg-ink text-white" : "border-line bg-card hover:border-ink-muted")}>
                  {Icon && <Icon className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />}{label}
                </button>
              );
            })}
          </div>
        </Reveal>

        {storeQ.isLoading && (
          <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6" role="status" aria-label="Loading featured products">
            {Array.from({ length: 6 }, (_, i) => (
              <div key={i} className="card-flat overflow-hidden p-0"><div className="skeleton aspect-square w-full rounded-none" /><div className="space-y-2 p-3"><div className="skeleton h-4 w-2/3" /><div className="skeleton h-4 w-1/3" /></div></div>
            ))}
          </div>
        )}
        {storeQ.isError && !featured.length && !failedProducts && (
          <div className="mt-6 rounded-card border border-line bg-elevated p-5 text-sm" role="alert">
            <p className="font-semibold">We could not load the featured products.</p>
            <p className="mt-1 text-ink-muted">Check your connection and try again.</p>
            <button type="button" className="btn-outline btn-sm mt-3" onClick={() => storeQ.refetch()}>Try again</button>
          </div>
        )}
        {shown.length && !storeQ.isLoading ? (
          <motion.div layout className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
            <AnimatePresence mode="popLayout">
              {shown.map((p) => (
                <motion.div
                  key={p.id}
                  layout
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.96 }}
                  transition={{ duration: 0.25 }}
                  className="group relative"
                >
                  <ProductCard product={p} />
                  <button type="button" onClick={() => quickAdd(p)} className="btn-primary btn-sm absolute inset-x-3 bottom-3 opacity-0 shadow-e2 transition focus:opacity-100 group-hover:opacity-100">Add to cart</button>
                </motion.div>
              ))}
            </AnimatePresence>
          </motion.div>
        ) : !storeQ.isLoading && !storeQ.isError && (
          <p className="mt-6 text-sm text-ink-muted">No products in this category yet. <Link to="/shop" className="font-semibold underline">Browse the shop</Link>.</p>
        )}
      </section>

      {/* ---------- Why choose Baraka ---------- */}
      <section className="section" aria-labelledby="why-heading">
        <Reveal>
          <Eyebrow>Why Baraka</Eyebrow>
          <h2 id="why-heading" className="h2">Why choose Baraka</h2>
        </Reveal>
        <Stagger className="mt-2 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {TRUST.map((t) => {
            const Icon = t.icon;
            return (
              <StaggerItem key={t.title}>
                <FlipCard
                  label={t.title}
                  front={(<>
                    <div className="flex h-11 w-11 items-center justify-center rounded-full bg-elevated text-ink"><Icon className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" /></div>
                    <h3 className="mt-4 font-display text-base font-bold">{t.title}</h3>
                    <p className="mt-auto text-xs font-semibold text-ink-muted">Tap or press Enter to see more</p>
                  </>)}
                  back={(<>
                    <div className="flex h-11 w-11 items-center justify-center rounded-full bg-card text-ink"><Icon className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" /></div>
                    <h3 className="mt-4 font-display text-base font-bold">{t.title}</h3>
                    <p className="mt-1 flex-1 text-sm leading-relaxed text-ink-muted">{t.text}</p>
                    <p className="text-xs font-semibold text-ink-muted">Tap again to flip back</p>
                  </>)}
                />
              </StaggerItem>
            );
          })}
        </Stagger>
      </section>

      <TestimonialsSection />
      <FaqSection />

      {/* ---------- Contact ---------- */}
      <section className="section pb-4" aria-labelledby="contact-heading">
        <Reveal className="card bg-elevated p-6 md:p-8" >
          <div style={{ boxShadow: "none" }}>
            <Eyebrow>Contact</Eyebrow>
            <h2 id="contact-heading" className="h2">Talk to us</h2>
            <p className="max-w-xl text-sm">Questions about a product or a service? Call us, or send a message and we will reply.</p>
            <div className="mt-5 flex flex-wrap gap-3">
              {phone && <a href={`tel:${phone.replace(/\s/g, "")}`} className="btn-primary"><Phone className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" /> Call {phone}</a>}
              {phone && <a href={waLink} target="_blank" rel="noreferrer" className="btn-outline"><MessageCircle className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" /> WhatsApp</a>}
              <Link to="/services" className="btn-ghost">Request a service</Link>
            </div>
            {settings.business_address && <p className="mt-4 text-sm text-ink-muted">{settings.business_address}</p>}
          </div>
        </Reveal>
      </section>

      {/* Floating WhatsApp / call button */}
      {phone && (
        <div className="float-contact fixed bottom-24 right-5 z-dropdown flex flex-col gap-2 lg:bottom-6">
          <a href={waLink} target="_blank" rel="noreferrer" aria-label="Chat on WhatsApp"
            className="flex h-12 w-12 items-center justify-center rounded-full bg-ink text-white shadow-e3 transition hover:bg-gray-700 active:scale-95"><MessageCircle className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" /></a>
          <a href={`tel:${phone.replace(/\s/g, "")}`} aria-label="Call Baraka"
            className="flex h-12 w-12 items-center justify-center rounded-full border border-line bg-card text-ink shadow-e3 transition hover:bg-elevated active:scale-95"><Phone className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" /></a>
        </div>
      )}

      {/* Add-to-cart confirmation */}
      <div aria-live="polite" className={cn("fixed bottom-24 left-1/2 z-toast -translate-x-1/2 whitespace-nowrap rounded-full bg-ink px-4 py-2 text-sm font-semibold text-white shadow-e3 transition", toast ? "opacity-100" : "pointer-events-none opacity-0")}>{toast}</div>
    </div>
  );
}

function catalogueCountFallback(store) {
  return (store.featured || []).length;
}
