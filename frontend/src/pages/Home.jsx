import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, BadgeCheck, ChevronLeft, ChevronRight, CreditCard, FileText, Headset, ShieldCheck, Sparkles, Truck } from "lucide-react";
import { useApi } from "../lib/api";
import { catalogApi } from "../services";
import { money, stockLabel } from "../lib/format";
import { useRecent } from "../lib/client";
import { useCalmMotion } from "../lib/theme";
import { cn } from "../lib/cn";
import { Empty, ErrorState, GridSkeleton, Skeleton } from "../components/ui";
import ProductCard, { ProductGrid, addToCart } from "../components/ProductCard";
import { ProductImage, RatingStars } from "../components/ProductImage";

const CATEGORY_TILES = [
  { name: "Smartphones", emoji: "📱", tint: "from-blue-100 to-sky-200 dark:from-brand/25 dark:to-accent/10" },
  { name: "Laptops", emoji: "💻", tint: "from-indigo-100 to-violet-200 dark:from-indigo-500/25 dark:to-violet-500/10" },
  { name: "Televisions", emoji: "📺", tint: "from-cyan-100 to-teal-200 dark:from-cyan-500/25 dark:to-teal-500/10" },
  { name: "Radios", emoji: "📻", tint: "from-amber-100 to-orange-200 dark:from-amber-500/25 dark:to-orange-500/10" },
  { name: "Power banks", emoji: "🔋", tint: "from-emerald-100 to-green-200 dark:from-emerald-500/25 dark:to-green-500/10" },
  { name: "Accessories", emoji: "🎧", tint: "from-pink-100 to-rose-200 dark:from-pink-500/25 dark:to-rose-500/10" },
  { name: "Speakers", emoji: "🔊", tint: "from-purple-100 to-fuchsia-200 dark:from-purple-500/25 dark:to-fuchsia-500/10" },
  { name: "Cameras", emoji: "📷", tint: "from-slate-100 to-slate-200 dark:from-slate-500/25 dark:to-slate-400/10" },
  { name: "Printers", emoji: "🖨️", tint: "from-lime-100 to-emerald-200 dark:from-lime-500/25 dark:to-emerald-500/10" },
  { name: "Home appliances", emoji: "🏠", tint: "from-teal-100 to-cyan-200 dark:from-teal-500/25 dark:to-cyan-500/10" },
];

const TRUST = [
  [BadgeCheck, "Genuine products", "Condition clearly shown"],
  [ShieldCheck, "Warranty included", "On items that carry one"],
  [Truck, "Fast delivery", "Huye to all of Rwanda"],
  [CreditCard, "Secure payment", "MoMo, Airtel, card, cash"],
  [Headset, "After-sales support", "Repairs and warranty help"],
];

const uniqueById = (list) => list.filter((p, i, all) => p && all.findIndex((x) => x?.id === p.id) === i);

function AdCard({ ad }) {
  useEffect(() => { catalogApi.adEvent(ad.id, "IMPRESSION").catch(() => {}); }, [ad.id]);
  const body = (
    <div className="card-flat relative flex h-full items-center gap-4 overflow-hidden bg-gradient-to-r from-brand/10 via-card to-accent/10">
      <span className="absolute right-3 top-3 rounded-full bg-warning/20 px-2 py-0.5 text-2xs font-bold uppercase text-warning">Sponsored</span>
      <div className="h-20 w-24 shrink-0 overflow-hidden rounded-control bg-elevated"><ProductImage product={{ name: ad.headline, imageUrl: ad.imageUrl }} /></div>
      <div className="min-w-0 pr-4">
        <h3 className="font-bold leading-snug">{ad.headline}</h3>
        <p className="line-clamp-2 text-sm text-ink-muted">{ad.message}</p>
      </div>
    </div>
  );
  return ad.productId ? (
    <Link to={`/product/${ad.productId}`} className="block rounded-card transition hover:-translate-y-0.5" onClick={() => catalogApi.adEvent(ad.id, "CLICK").catch(() => {})}>{body}</Link>
  ) : body;
}

function Hero({ content, featured, ads }) {
  const { t } = useTranslation();
  const calm = useCalmMotion();
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const heroContent = content.filter((c) => c.slot === "HERO");
  const slides = heroContent.length
    ? heroContent.map((c) => ({ title: c.title, body: c.body, image: c.image_url }))
    : [{ title: t("home.title"), body: t("home.subtitle") }];
  const product = featured[0];
  const count = slides.length;

  useEffect(() => {
    if (paused || calm || count < 2) return;
    const timer = setInterval(() => setIndex((i) => (i + 1) % count), 6500);
    return () => clearInterval(timer);
  }, [paused, calm, count]);
  useEffect(() => { if (index >= count) setIndex(0); }, [count, index]);

  const slide = slides[index % count] ?? slides[0];
  return (
    <section aria-roledescription="carousel" aria-label="Featured promotions" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}
      className="relative overflow-hidden rounded-modal bg-navy text-white shadow-e2">
      <div aria-hidden="true" className="absolute -right-24 -top-28 h-96 w-96 rounded-full bg-brand/50 blur-3xl" />
      <div aria-hidden="true" className="absolute -bottom-32 left-1/3 h-80 w-80 rounded-full bg-accent/30 blur-3xl" />
      <div className="relative grid gap-6 px-6 py-10 md:grid-cols-[1.15fr_1fr] md:items-center md:px-12 md:py-14">
        <div>
          <p className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-accent/30 bg-accent/10 px-3 py-1 text-2xs font-bold uppercase tracking-wider text-accent"><Sparkles className="h-3.5 w-3.5" />BARAKA RWANDA · Huye</p>
          <AnimatePresence mode="wait">
            <motion.div key={index} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.35 }}>
              <h1 className="text-3xl font-extrabold leading-[1.1] tracking-tight sm:text-4xl lg:text-5xl">{slide.title}</h1>
              <p className="mt-3 max-w-lg text-sm leading-relaxed text-slate-300 sm:text-base">{slide.body}</p>
            </motion.div>
          </AnimatePresence>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link to="/shop" className="btn-accent btn-lg">Shop now <ArrowRight className="h-4 w-4" /></Link>
            <Link to="/services" className="btn btn-lg border border-white/25 text-white hover:bg-white/10">Get online help</Link>
          </div>
          {count > 1 && (
            <div className="mt-8 flex items-center gap-2" aria-label="Choose slide">
              <button type="button" aria-label="Previous slide" className="grid h-8 w-8 place-items-center rounded-full border border-white/20 hover:bg-white/10" onClick={() => setIndex((i) => (i - 1 + count) % count)}><ChevronLeft className="h-4 w-4" /></button>
              {slides.map((_, i) => (
                <button key={i} type="button" aria-label={`Go to slide ${i + 1}`} aria-current={i === index} onClick={() => setIndex(i)}
                  className={cn("h-2 rounded-full transition-all", i === index ? "w-6 bg-accent" : "w-2 bg-white/30 hover:bg-white/60")} />
              ))}
              <button type="button" aria-label="Next slide" className="grid h-8 w-8 place-items-center rounded-full border border-white/20 hover:bg-white/10" onClick={() => setIndex((i) => (i + 1) % count)}><ChevronRight className="h-4 w-4" /></button>
            </div>
          )}
        </div>

        <div className="relative hidden md:block">
          <div className={cn("relative mx-auto aspect-square w-full max-w-sm rounded-modal border border-white/15 bg-white/10 p-6 shadow-e3 backdrop-blur", !calm && "animate-float")}>
            {product ? (
              <>
                <div className="h-full w-full overflow-hidden rounded-card bg-white"><ProductImage product={ads.find((a) => a.placement === "HOME_HERO") ?? product} priority /></div>
                <div className="absolute -bottom-4 -left-6 max-w-[13rem] rounded-card bg-card p-3 text-ink shadow-e3">
                  <p className="truncate text-2xs font-bold uppercase tracking-wide text-brand">Featured</p>
                  <p className="line-clamp-1 text-sm font-bold">{product.name}</p>
                  <div className="mt-1 flex items-center justify-between gap-2">
                    <span className="text-sm font-extrabold">{money(product.discountPrice ?? product.price)}</span>
                    <button type="button" className="btn-primary btn-sm" disabled={!stockLabel(product.available).inStock} onClick={() => addToCart(product)}>Add</button>
                  </div>
                </div>
                {product.rating != null && (
                  <div className="absolute -right-4 top-6 rounded-card bg-card px-3 py-2 text-ink shadow-e2"><RatingStars value={product.rating} size="md" /></div>
                )}
              </>
            ) : <div className="grid h-full place-items-center text-6xl">⚡</div>}
          </div>
        </div>
      </div>
    </section>
  );
}

function Rail({ title, subtitle, products, to = "/shop", eyebrow }) {
  if (!products?.length) return null;
  return (
    <section className="section">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
        <div>
          {eyebrow && <p className="text-2xs font-bold uppercase tracking-wider text-brand">{eyebrow}</p>}
          <h2 className="text-xl font-extrabold tracking-tight md:text-2xl">{title}</h2>
          {subtitle && <p className="text-sm text-ink-muted">{subtitle}</p>}
        </div>
        <Link to={to} className="flex items-center gap-1 text-sm font-bold text-brand hover:underline">View all <ArrowRight className="h-4 w-4" /></Link>
      </div>
      <ProductGrid products={products} />
    </section>
  );
}

function StoreSkeleton() {
  return (
    <div className="space-y-8" role="status" aria-label="Loading store">
      <Skeleton className="h-72 w-full rounded-modal md:h-96" />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-24 rounded-card" />)}</div>
      <GridSkeleton count={8} />
    </div>
  );
}

export default function Home() {
  const q = useApi("/public/store");
  const recent = useRecent();

  if (q.isPending) return <StoreSkeleton />;
  if (q.isError) return <ErrorState message="We could not load the store right now. Check your connection and try again." retry={q.refetch} />;
  const s = q.data;

  return <HomeContent s={s} recent={recent} />;
}

function HomeContent({ s, recent }) {
  const testimonials = s.content.filter((c) => c.slot === "TESTIMONIAL");
  const featured = uniqueById(s.featured ?? []);
  const latest = uniqueById(s.latest ?? []);
  const best = uniqueById(s.bestSellers ?? []);
  const offers = uniqueById([...featured, ...latest]).filter((p) => p.discountPrice != null).slice(0, 8);
  const recommended = uniqueById([...best, ...featured, ...latest]).slice(0, 8);
  const banners = s.ads.filter((a) => a.placement !== "HOME_HERO");
  const categoryCount = useMemo(() => new Set(featured.concat(latest).map((p) => p.category)).size, [featured, latest]);

  return (
    <>
      <Hero content={s.content} featured={featured} ads={s.ads} />

      <ul className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
        {TRUST.map(([Icon, title, text]) => (
          <li key={title} className="flex items-center gap-2 rounded-card border border-line/70 bg-card px-2.5 py-2.5 shadow-e1 sm:gap-2.5 sm:px-3">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-control bg-brand/10 text-brand sm:h-9 sm:w-9"><Icon className="h-4 w-4 sm:h-[18px] sm:w-[18px]" /></span>
            <span className="min-w-0"><span className="block text-2xs font-bold leading-tight sm:text-xs">{title}</span><span className="block text-[10px] leading-tight text-ink-muted sm:text-2xs">{text}</span></span>
          </li>
        ))}
      </ul>

      <section className="section" aria-label="Shop by category">
        <div className="mb-3 flex items-end justify-between gap-2">
          <div>
            <p className="text-2xs font-bold uppercase tracking-wider text-brand">Explore</p>
            <h2 className="text-xl font-extrabold tracking-tight md:text-2xl">Shop by category</h2>
          </div>
          <Link to="/shop" className="flex items-center gap-1 text-sm font-bold text-brand hover:underline">All products <ArrowRight className="h-4 w-4" /></Link>
        </div>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
          {s.categories.map((c) => {
            const tile = CATEGORY_TILES.find((x) => x.name.toLowerCase() === c.name.toLowerCase()) ?? { emoji: "🔌", tint: "from-slate-100 to-blue-100 dark:from-slate-500/20 dark:to-brand/10" };
            return (
              <Link key={c.id} to={`/shop?category=${c.id}`} className={cn("group relative overflow-hidden rounded-card border border-line/60 bg-gradient-to-br p-4 transition hover:-translate-y-0.5 hover:shadow-e2", tile.tint)}>
                <span className="block text-2xl" aria-hidden="true">{tile.emoji}</span>
                <span className="mt-2 block text-sm font-bold text-ink">{c.name}</span>
                <span className="mt-0.5 flex items-center gap-1 text-2xs font-semibold text-ink-muted">Browse <ArrowRight className="h-3 w-3 transition group-hover:translate-x-0.5" /></span>
              </Link>
            );
          })}
        </div>
      </section>

      {banners.length > 0 && (
        <section className="section grid gap-3 md:grid-cols-2" aria-label="Promotions">
          {banners.slice(0, 2).map((a) => <AdCard key={a.id} ad={a} />)}
        </section>
      )}

      <Rail title="Featured products" eyebrow="Hand-picked" subtitle="Popular items our customers love" products={featured} to="/shop" />

      {offers.length > 0 && <Rail title="Special offers" eyebrow="Save now" subtitle="Real discounts on limited stock" products={offers} to="/promotions" />}

      {best.length > 0 && <Rail title="Best sellers" eyebrow="Trending" subtitle="What Rwandan customers buy most" products={best} to="/shop?sort=popular" />}

      {latest.length > 0 && <Rail title="New arrivals" eyebrow="Just in" products={latest} to="/shop?sort=newest" />}

      <section className="section rounded-modal border border-line/70 bg-gradient-to-r from-brand/10 to-accent/10 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-2xs font-bold uppercase tracking-wider text-brand">Shop by budget</p>
            <h2 className="text-xl font-extrabold tracking-tight">Affordable electronics for every plan</h2>
          </div>
          <div className="flex flex-wrap gap-2">
            {[10000, 25000, 50000, 100000, 250000].map((v) => (
              <Link key={v} to={`/shop?maxPrice=${v}`} className="btn-outline btn-sm">Under {money(v)}</Link>
            ))}
          </div>
        </div>
      </section>

      {recommended.length > 0 && <Rail title="Recommended for you" eyebrow="Picked for you" products={recommended} to="/shop" />}

      {recent.length > 0 && (
        <section className="section">
          <div className="mb-3 flex items-end justify-between"><h2 className="text-xl font-extrabold tracking-tight md:text-2xl">Recently viewed</h2><Link to="/shop" className="text-sm font-bold text-brand hover:underline">Continue shopping</Link></div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">{recent.slice(0, 4).map((p) => <ProductCard key={p.id} p={p} />)}</div>
        </section>
      )}

      {s.brands.length > 0 && (
        <section className="section">
          <h2 className="mb-3 text-xl font-extrabold tracking-tight md:text-2xl">Popular brands</h2>
          <div className="flex flex-wrap gap-2">{s.brands.map((b) => <Link key={b.id} to={`/shop?brand=${b.id}`} className="rounded-card border border-line bg-card px-4 py-2.5 text-sm font-bold text-ink-muted shadow-e1 transition hover:-translate-y-0.5 hover:border-brand hover:text-brand">{b.name}</Link>)}</div>
        </section>
      )}

      {s.services.length > 0 && (
        <section className="section">
          <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
            <div><p className="text-2xs font-bold uppercase tracking-wider text-brand">Need paperwork?</p><h2 className="text-xl font-extrabold tracking-tight md:text-2xl">Digital services</h2></div>
            <Link to="/services" className="flex items-center gap-1 text-sm font-bold text-brand hover:underline">All services <ArrowRight className="h-4 w-4" /></Link>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {s.services.slice(0, 6).map((v) => (
              <Link key={v.id} to={`/services?service=${v.id}`} className="card group flex flex-col gap-1.5 transition hover:-translate-y-0.5 hover:border-brand/40 hover:shadow-e2">
                <span className="grid h-10 w-10 place-items-center rounded-control bg-brand/10 text-brand"><FileText className="h-5 w-5" /></span>
                <h3 className="font-bold group-hover:text-brand">{v.name}</h3>
                <p className="line-clamp-2 text-sm text-ink-muted">{v.description}</p>
                <p className="mt-auto pt-1 text-sm font-extrabold">From {money(v.price)}</p>
              </Link>
            ))}
          </div>
          <p className="mt-3 rounded-control border border-warning/30 bg-warning/10 px-3 py-2 text-xs text-ink-muted">BARAKA is a private assistance service. It is not an official government platform.</p>
        </section>
      )}

      {s.zones.length > 0 && (
        <section className="section">
          <h2 className="mb-3 text-xl font-extrabold tracking-tight md:text-2xl">Delivery across Rwanda</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {s.zones.map((z) => (
              <div key={z.id} className="card-flat text-sm">
                <h3 className="font-bold">{z.name}</h3>
                <p className="text-ink-muted">{z.district}</p>
                <p className="mt-2 font-extrabold text-brand">{money(z.fee)}</p>
                <p className="text-xs text-ink-muted">About {z.etaDays} day{z.etaDays === 1 ? "" : "s"}{z.freeOver != null && ` · free over ${money(z.freeOver)}`}</p>
                {z.codAllowed && <p className="mt-1 text-2xs font-bold text-success">Cash on delivery available</p>}
              </div>
            ))}
          </div>
        </section>
      )}

      {testimonials.length > 0 && (
        <section className="section">
          <h2 className="mb-3 text-xl font-extrabold tracking-tight md:text-2xl">Customer reviews</h2>
          <div className="grid gap-3 md:grid-cols-3">
            {testimonials.map((x) => (
              <blockquote key={x.title} className="card-flat relative text-sm">
                <span aria-hidden="true" className="absolute right-4 top-1 text-4xl font-black text-brand/15">”</span>
                <p className="leading-relaxed text-ink-muted">{x.body}</p>
                <footer className="mt-3 flex items-center gap-2 text-xs font-bold text-ink"><span className="grid h-7 w-7 place-items-center rounded-full bg-brand/10 text-brand">{x.title?.[0] ?? "C"}</span>{x.title}</footer>
              </blockquote>
            ))}
          </div>
        </section>
      )}

      {!featured.length && !latest.length && !best.length && (
        <div className="section"><Empty message="Products are being added. Check back soon." action={<Link to="/services" className="btn-primary btn-sm">Explore digital services</Link>} /></div>
      )}

      <span className="sr-only">{categoryCount} categories with products in featured listings</span>
    </>
  );
}
