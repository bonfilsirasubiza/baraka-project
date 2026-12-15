import { useEffect } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { BadgeCheck, FileText, Headset, Truck } from "lucide-react";
import { api, useApi, useAction } from "../lib/api";
import { money } from "../lib/format";
import { Query } from "../components/ui";
import { ProductGrid } from "../components/ProductCard";
import { Form } from "../components/Form";

function Ad({ ad }) {
  useEffect(() => { api.post(`/public/ads/${ad.id}/events`, { type: "IMPRESSION" }).catch(() => {}); }, [ad.id]);
  const body = (
    <div className="card relative flex items-center gap-4 border-orange-200 bg-orange-50">
      <span className="absolute right-2 top-2 text-[10px] font-bold uppercase text-slate-500">Sponsored</span>
      {ad.imageUrl && <img src={ad.imageUrl} alt="" loading="lazy" className="h-20 w-28 rounded-lg object-cover" />}
      <div><h3 className="font-bold">{ad.headline}</h3><p className="text-sm text-slate-600">{ad.message}</p></div>
    </div>
  );
  return ad.productId ? <Link to={`/product/${ad.productId}`} onClick={() => api.post(`/public/ads/${ad.id}/events`, { type: "CLICK" }).catch(() => {})}>{body}</Link> : body;
}

const Section = ({ title, products }) => (products.length ? <section className="mt-6"><h2 className="h2">{title}</h2><ProductGrid products={products} /></section> : null);

export default function Home() {
  const { t } = useTranslation();
  const q = useApi("/public/store");
  const subscribe = useAction((v) => api.post("/public/newsletter", v));
  return (
    <Query q={q}>{(s) => {
      const hero = s.content.find((c) => c.slot === "HERO");
      const testimonials = s.content.filter((c) => c.slot === "TESTIMONIAL");
      return (
        <>
          <section className="relative overflow-hidden rounded-2xl bg-navy px-6 py-10 text-white shadow-lift md:px-10 md:py-14">
            <div aria-hidden="true" className="absolute -right-16 -top-20 h-72 w-72 rounded-full bg-brand/40 blur-3xl" />
            <div aria-hidden="true" className="absolute -bottom-24 right-40 h-64 w-64 rounded-full bg-cyan-accent/30 blur-3xl" />
            <div className="relative max-w-xl">
              <h1 className="text-3xl font-extrabold leading-tight md:text-5xl">{hero?.title ?? t("home.title")}</h1>
              <p className="mt-3 text-slate-300">{hero?.body ?? t("home.subtitle")}</p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link to="/shop" className="btn-primary">{t("home.shopNow")}</Link>
                <Link to="/services" className="btn border border-white/30 text-white hover:bg-white/10">{t("home.getHelp")}</Link>
              </div>
            </div>
          </section>
          <ul className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
            {[[BadgeCheck, "Condition shown on every item"], [Truck, "Delivery or store pickup"], [FileText, "Help with online services"], [Headset, "After-sales support"]].map(([Icon, text]) => (
              <li key={text} className="card flex items-center gap-2 text-sm font-semibold"><Icon className="h-5 w-5 shrink-0 text-brand" />{text}</li>
            ))}
          </ul>
          <nav aria-label="Categories" className="mt-5 flex gap-2 overflow-x-auto pb-2">
            {s.categories.map((c) => <Link key={c.id} to={`/shop?category=${c.id}`} className="btn-ghost btn-sm whitespace-nowrap">{c.name}</Link>)}
          </nav>
          <div className="mt-3 grid gap-3 md:grid-cols-2">{s.ads.filter((a) => a.placement.startsWith("HOME")).map((a) => <Ad key={a.id} ad={a} />)}</div>
          <Section title="Featured" products={s.featured} />
          <Section title="Special offers" products={[...s.featured, ...s.latest].filter((p, i, all) => p.discountPrice != null && all.findIndex((x) => x.id === p.id) === i).slice(0, 4)} />
          <Section title="Best sellers" products={s.bestSellers} />
          <Section title="Latest arrivals" products={s.latest} />
          <section className="mt-6"><h2 className="h2">Shop by budget</h2>
            <div className="flex flex-wrap gap-2">{[10000, 50000, 150000, 300000].map((v) => <Link key={v} className="btn-ghost" to={`/shop?maxPrice=${v}`}>Under {money(v)}</Link>)}</div>
          </section>
          {s.brands.length > 0 && <section className="mt-6"><h2 className="h2">Brands</h2><div className="flex flex-wrap gap-2">{s.brands.map((b) => <Link key={b.id} className="btn-ghost btn-sm" to={`/shop?brand=${b.id}`}>{b.name}</Link>)}</div></section>}
          {s.services.length > 0 && <section className="mt-6"><h2 className="h2">Digital services</h2><div className="grid gap-3 md:grid-cols-3">
            {s.services.slice(0, 6).map((v) => <Link key={v.id} to="/services" className="card transition hover:-translate-y-1"><h3 className="font-semibold">{v.name}</h3><p className="text-sm text-slate-600">{v.description}</p><p className="mt-2 text-sm font-bold">From {money(v.price)}</p></Link>)}
          </div></section>}
          {s.zones.length > 0 && <section className="mt-6"><h2 className="h2">Delivery</h2><div className="grid gap-3 md:grid-cols-3">
            {s.zones.map((z) => <div key={z.id} className="card text-sm"><h3 className="font-semibold">{z.name}</h3><p>{money(z.fee)} - about {z.etaDays} day(s)</p>{z.freeOver != null && <p className="text-emerald-700">Free above {money(z.freeOver)}</p>}</div>)}
          </div></section>}
          {testimonials.length > 0 && <section className="mt-6"><h2 className="h2">From our customers</h2><div className="grid gap-3 md:grid-cols-3">{testimonials.map((x) => <blockquote key={x.title} className="card text-sm">{x.body}<footer className="mt-2 font-semibold">{x.title}</footer></blockquote>)}</div></section>}
          <section className="card mt-6 max-w-lg"><h2 className="h2">Offers by email</h2>
            <Form action={subscribe} submitLabel="Subscribe" onSubmit={(v) => subscribe.mutate(v)} fields={[{ name: "email", type: "email", required: true, wide: true }, { name: "consent", type: "checkbox", label: "I agree to receive offers. I can unsubscribe at any time." }]} />
          </section>
        </>
      );
    }}</Query>
  );
}
