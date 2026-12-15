import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQueries } from "@tanstack/react-query";
import { ArrowDownUp, Filter, Grid2X2, Heart, List, SearchX, ShoppingCart, SlidersHorizontal, Trash2, X, Zap } from "lucide-react";
import { toast } from "sonner";
import { useApi } from "../lib/api";
import { catalogApi } from "../services";
import { money, promoText, stockLabel } from "../lib/format";
import { Countdown, FlashSaleStrip, timedPromotions } from "../components/FlashSale";
import { useCompare } from "../lib/client";
import { cn } from "../lib/cn";
import { Badge, Breadcrumbs, Chip, Drawer, Empty, GridSkeleton, PageHeader, Pager, Query, Skeleton } from "../components/ui";
import ProductCard, { ProductGrid, addToCart } from "../components/ProductCard";
import { ProductImage, RatingStars } from "../components/ProductImage";
import { useWishlistToggle } from "../lib/wishlist";

const SORTS = [
  ["new", "Newest first"], ["popular", "Most popular"], ["rating", "Top rated"], ["price_asc", "Price: low to high"], ["price_desc", "Price: high to low"], ["name", "Name: A to Z"],
];
const CONDITIONS = [["NEW", "New"], ["USED", "Used"], ["REFURBISHED", "Refurbished"]];
const PRICE_MAX = 1_000_000;

function FilterPanel({ store, params, set, clearAll }) {
  const categories = store?.categories ?? [];
  const brands = store?.brands ?? [];
  const get = (k) => params.get(k) ?? "";
  const maxPrice = Number(get("maxPrice") || PRICE_MAX);
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <p className="flex items-center gap-2 text-sm font-bold"><SlidersHorizontal className="h-4 w-4 text-brand" />Filters</p>
        <button type="button" className="text-xs font-semibold text-brand hover:underline" onClick={clearAll}>Clear all</button>
      </div>
      <fieldset>
        <legend className="label">Category</legend>
        <div className="max-h-48 space-y-1 overflow-y-auto pr-1">
          <label className="flex cursor-pointer items-center gap-2 rounded-control px-1.5 py-1 text-sm hover:bg-elevated">
            <input type="radio" name="category" className="accent-brand" checked={!get("category")} onChange={() => set("category", "")} />All categories
          </label>
          {categories.map((c) => (
            <label key={c.id} className="flex cursor-pointer items-center gap-2 rounded-control px-1.5 py-1 text-sm hover:bg-elevated">
              <input type="radio" name="category" className="accent-brand" checked={get("category") === String(c.id)} onChange={() => set("category", String(c.id))} />{c.name}
            </label>
          ))}
        </div>
      </fieldset>
      <div>
        <label className="label" htmlFor="filter-brand">Brand</label>
        <select id="filter-brand" className="input" value={get("brand")} onChange={(e) => set("brand", e.target.value)}>
          <option value="">All brands</option>
          {brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
        </select>
      </div>
      <div>
        <p className="label">Maximum price</p>
        <input type="range" aria-label="Maximum price" min="0" max={PRICE_MAX} step="10000" value={Math.min(maxPrice, PRICE_MAX)} onChange={(e) => set("maxPrice", e.target.value === String(PRICE_MAX) ? "" : e.target.value)} className="w-full accent-brand" />
        <div className="mt-1.5 flex items-center gap-2 text-xs">
          <input type="number" min="0" inputMode="numeric" aria-label="Max price in RWF" placeholder="Any" value={get("maxPrice")} onChange={(e) => set("maxPrice", e.target.value)} className="input py-1.5" />
          <span className="shrink-0 font-semibold text-ink-muted">Up to {money(maxPrice)}</span>
        </div>
      </div>
      <fieldset>
        <legend className="label">Condition</legend>
        <div className="flex flex-wrap gap-1.5">
          {CONDITIONS.map(([v, l]) => (
            <button key={v} type="button" aria-pressed={get("condition") === v} onClick={() => set("condition", get("condition") === v ? "" : v)}
              className={cn("chip transition", get("condition") === v && "border-brand bg-brand/10 text-brand")}>{l}</button>
          ))}
        </div>
      </fieldset>
      <div>
        <label className="label" htmlFor="filter-rating">Customer rating</label>
        <select id="filter-rating" className="input" value={get("minRating")} onChange={(e) => set("minRating", e.target.value)}>
          <option value="">Any rating</option>
          <option value="4">4 stars and up</option>
          <option value="3">3 stars and up</option>
          <option value="2">2 stars and up</option>
        </select>
      </div>
      <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold">
        <input type="checkbox" className="h-4 w-4 accent-brand" checked={get("inStock") === "true"} onChange={(e) => set("inStock", e.target.checked ? "true" : "")} />
        In stock only
      </label>
    </div>
  );
}

export function Shop() {
  const [params, setParams] = useSearchParams();
  const store = useApi("/public/store", null, { staleTime: 300_000 }).data;
  const [filtersOpen, setFiltersOpen] = useState(false);
  const page = Number(params.get("page") ?? 0);
  const view = params.get("view") === "list" ? "list" : "grid";
  const query = useMemo(() => {
    const allowed = ["q", "category", "brand", "minPrice", "maxPrice", "condition", "inStock", "minRating", "sort", "page", "size"];
    const out = Object.fromEntries([...params.entries()].filter(([k]) => allowed.includes(k)));
    return out;
  }, [params]);
  const q = useApi("/products", query, { placeholderData: (prev) => prev });

  const set = (k, v) => {
    const next = new URLSearchParams(params);
    if (v === "" || v == null || v === false) next.delete(k); else next.set(k, v);
    if (k !== "page") next.delete("page");
    setParams(next, { replace: true });
  };
  const clearAll = () => { const next = new URLSearchParams(); if (params.get("q")) next.set("q", params.get("q")); setParams(next, { replace: true }); };

  const activeFilters = [];
  const add = (key, label) => activeFilters.push({ key, label });
  if (params.get("category") && store) add("category", store.categories.find((c) => String(c.id) === params.get("category"))?.name ?? "Category");
  if (params.get("brand") && store) add("brand", store.brands.find((b) => String(b.id) === params.get("brand"))?.name ?? "Brand");
  if (params.get("condition")) add("condition", CONDITIONS.find(([v]) => v === params.get("condition"))?.[1] ?? params.get("condition"));
  if (params.get("minRating")) add("minRating", `${params.get("minRating")}★ and up`);
  if (params.get("maxPrice")) add("maxPrice", `Under ${money(params.get("maxPrice"))}`);
  if (params.get("minPrice")) add("minPrice", `From ${money(params.get("minPrice"))}`);
  if (params.get("inStock") === "true") add("inStock", "In stock only");

  const searchTerm = params.get("q");
  const filterProps = { store, params, set, clearAll };

  return (
    <>
      <Breadcrumbs items={[{ label: "Home", to: "/" }, { label: "Shop" }]} />
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="h1">{searchTerm ? <>Results for “{searchTerm}”</> : "Shop electronics"}</h1>
          <p className="mt-1 text-sm text-ink-muted">Genuine products with clear conditions and honest prices.</p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" className="btn-outline btn-sm lg:hidden" onClick={() => setFiltersOpen(true)}><Filter className="h-3.5 w-3.5" />Filters{activeFilters.length > 0 && ` (${activeFilters.length})`}</button>
          <div className="hidden rounded-control border border-line bg-card p-0.5 sm:flex" role="group" aria-label="Layout">
            <button type="button" aria-label="Grid view" aria-pressed={view === "grid"} onClick={() => set("view", "")} className={cn("grid h-8 w-8 place-items-center rounded-[0.4rem]", view === "grid" ? "bg-brand text-white" : "text-ink-muted hover:text-ink")}><Grid2X2 className="h-4 w-4" /></button>
            <button type="button" aria-label="List view" aria-pressed={view === "list"} onClick={() => set("view", "list")} className={cn("grid h-8 w-8 place-items-center rounded-[0.4rem]", view === "list" ? "bg-brand text-white" : "text-ink-muted hover:text-ink")}><List className="h-4 w-4" /></button>
          </div>
          <label className="flex items-center gap-2 rounded-control border border-line bg-card px-2.5 py-1.5 text-xs font-semibold">
            <ArrowDownUp className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
            <span className="sr-only">Sort products</span>
            <select aria-label="Sort products" value={params.get("sort") === "newest" ? "new" : params.get("sort") ?? "new"} onChange={(e) => set("sort", e.target.value === "new" ? "" : e.target.value)} className="bg-transparent text-xs font-semibold outline-none">
              {SORTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </label>
        </div>
      </div>

      {activeFilters.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center gap-1.5">
          {activeFilters.map((f) => <Chip key={f.key} onRemove={() => set(f.key, "")}>{f.label}</Chip>)}
          <button type="button" className="text-xs font-bold text-danger hover:underline" onClick={clearAll}>Clear all</button>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[15rem_minmax(0,1fr)]">
        <aside className="hidden lg:block">
          <div className="card-flat sticky top-36"><FilterPanel {...filterProps} /></div>
        </aside>

        <div className="min-w-0">
          <Query q={q} skeleton={<GridSkeleton count={8} />}>
            {(d) => d.items.length === 0 ? (
              <Empty icon={SearchX} message="No products match these filters. Try removing a filter or searching for something else."
                action={<div className="mt-2 flex flex-wrap justify-center gap-2"><button type="button" className="btn-outline btn-sm" onClick={clearAll}>Clear filters</button><Link to="/shop" className="btn-primary btn-sm">Browse all products</Link></div>} />
            ) : (
              <>
                <p className="mb-3 text-xs text-ink-muted">Showing {d.items.length} of {d.total} product{d.total === 1 ? "" : "s"}</p>
                <ProductGrid products={d.items} variant={view} />
                <Pager data={d} page={page} setPage={(p) => set("page", String(p))} />
              </>
            )}
          </Query>
        </div>
      </div>

      <Drawer open={filtersOpen} onClose={() => setFiltersOpen(false)} title="Filters" side="left"
        footer={<button type="button" className="btn-primary w-full" onClick={() => setFiltersOpen(false)}>Show results</button>}>
        <FilterPanel {...filterProps} />
      </Drawer>
    </>
  );
}

export function Wishlist() {
  const q = useApi("/wishlist");
  const { toggle } = useWishlistToggle();
  return (
    <>
      <PageHeader title="My wishlist" subtitle="Items you saved for later.">
        {q.data?.length > 0 && (
          <button type="button" className="btn-primary btn-sm" onClick={() => {
            let added = 0;
            q.data.forEach((p) => { if (stockLabel(p.available).inStock) { added += 1; addToCartNoOpen(p); } });
            if (added) toast.success(`${added} item${added === 1 ? "" : "s"} added to cart`); else toast.error("None of these items are in stock");
          }}><ShoppingCart className="h-4 w-4" />Add all to cart</button>
        )}
      </PageHeader>
      <Query q={q} skeleton={<GridSkeleton count={4} />}>
        {(list) => list.length === 0 ? <Empty icon={Heart} message="Your wishlist is empty. Tap the heart on any product to save it." action={<Link to="/shop" className="btn-primary btn-sm">Browse products</Link>} /> : (
          <>
            <ProductGrid products={list} />
            <div className="mt-4 flex flex-wrap gap-2">
              {list.map((p) => <button key={p.id} type="button" className="btn-danger btn-sm" onClick={() => toggle(p)}><Trash2 className="h-3.5 w-3.5" />Remove {p.name}</button>)}
            </div>
          </>
        )}
      </Query>
    </>
  );
}

function addToCartNoOpen(p) {
  // Uses cart directly to avoid opening the drawer once per item.
  import("../lib/cart").then(({ cart }) => cart.add(p));
}

export function Compare() {
  const { ids, remove, clear } = useCompare();
  const results = useQueries({
    queries: ids.map((id) => ({ queryKey: [`/products/${id}`, null], queryFn: () => catalogApi.product(id), retry: false })),
  });
  if (ids.length === 0) {
    return <><PageHeader title="Compare products" /><Empty message="Choose up to 4 products to compare. Use the Compare checkbox on any product card." action={<Link to="/shop" className="btn-primary btn-sm">Browse products</Link>} /></>;
  }
  const loading = results.some((r) => r.isPending);
  const products = results.map((r) => r.data).filter(Boolean);
  const errors = results.filter((r) => r.isError).length;
  const rows = [
    ["Price", (p) => <span className="font-extrabold">{money(p.discountPrice ?? p.price)}{p.discountPrice != null && <s className="ml-1 block text-xs font-normal text-ink-muted">{money(p.price)}</s>}</span>],
    ["Condition", (p) => <Badge value={p.condition} />],
    ["Brand", (p) => p.brand || "—"],
    ["Category", (p) => p.category || "—"],
    ["Rating", (p) => p.rating != null ? <RatingStars value={p.rating} /> : "No reviews"],
    ["Availability", (p) => { const s = stockLabel(p.available); return <span className={s.inStock ? "text-success" : "text-danger"}>{s.text}</span>; }],
    ["Warranty", (p) => p.warrantyMonths > 0 ? `${p.warrantyMonths} months` : "None"],
    ["SKU", (p) => p.sku],
  ];
  return (
    <>
      <PageHeader title="Compare products" subtitle={`${ids.length} of 4 products selected`}>
        <button type="button" className="btn-outline btn-sm" onClick={clear}>Clear comparison</button>
      </PageHeader>
      {errors > 0 && <p className="mb-3 rounded-control bg-warning/10 px-3 py-2 text-xs text-warning">{errors} product{errors === 1 ? "" : "s"} could not be loaded and {errors === 1 ? "was" : "were"} skipped.</p>}
      {loading ? <div className="space-y-3"><Skeleton className="h-28 w-full" /><Skeleton className="h-60 w-full" /></div> : products.length === 0 ? <Empty message="No products to compare." /> : (
        <div className="overflow-x-auto rounded-card border border-line bg-card shadow-e1">
          <table className="w-full min-w-[36rem] text-left text-sm">
            <thead>
              <tr className="border-b border-line bg-elevated">
                <th scope="col" className="sticky left-0 z-10 w-28 bg-elevated p-3 text-2xs font-bold uppercase text-ink-muted">Product</th>
                {products.map((p) => (
                  <td key={p.id} className="min-w-40 p-3 align-top">
                    <div className="relative">
                      <button type="button" className="absolute right-0 top-0 grid h-7 w-7 place-items-center rounded-full bg-elevated text-ink-muted hover:text-danger" aria-label={`Remove ${p.name}`} onClick={() => remove(p.id)}><X className="h-3.5 w-3.5" /></button>
                      <Link to={`/product/${p.id}`} className="mx-auto block h-24 w-24 overflow-hidden rounded-control bg-elevated"><ProductImage product={p} /></Link>
                      <Link to={`/product/${p.id}`} className="mt-2 line-clamp-2 block text-center text-sm font-bold hover:text-brand">{p.name}</Link>
                    </div>
                  </td>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map(([label, render]) => (
                <tr key={label} className="border-t border-line/70">
                  <th scope="row" className="sticky left-0 z-10 bg-card p-3 text-xs font-bold text-ink-muted">{label}</th>
                  {products.map((p) => <td key={p.id} className="p-3 align-top">{render(p)}</td>)}
                </tr>
              ))}
              <tr className="border-t border-line/70">
                <th scope="row" className="sticky left-0 z-10 bg-card p-3 text-xs font-bold text-ink-muted">Add to cart</th>
                {products.map((p) => {
                  const inStock = stockLabel(p.available).inStock;
                  return <td key={p.id} className="p-3"><button type="button" className="btn-primary btn-sm w-full" disabled={!inStock} onClick={() => addToCart(p)}>{inStock ? "Add to cart" : "Out of stock"}</button></td>;
                })}
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

export function Promotions() {
  const q = useApi("/public/store");
  return (
    <>
      <PageHeader eyebrow="Save more" title="Promotions and special offers" subtitle="Real discounts on selected electronics while stock lasts." />
      <Query q={q} skeleton={<GridSkeleton count={8} />}>
        {(s) => {
          const seen = new Set();
          const offers = [...s.featured, ...s.latest, ...s.bestSellers].filter((p) => {
            if (p.discountPrice == null || seen.has(p.id)) return false;
            seen.add(p.id); return true;
          });
          const banners = s.ads.filter((a) => a.placement !== "HOME_HERO");
          const campaigns = timedPromotions(s.promotions);
          return (
            <>
              <FlashSaleStrip campaigns={s.promotions} className="mb-6" />
              {campaigns.length > 0 && (
                <section aria-label="Active offers" className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {campaigns.map((c) => (
                    <article key={c.id} className="card-flat flex flex-col gap-2 border-accent/30 bg-gradient-to-br from-brand/10 via-card to-accent/10">
                      <p className="flex items-center gap-1.5 text-2xs font-bold uppercase tracking-wider text-brand"><Zap className="h-3.5 w-3.5" />{c.scope === "ALL" ? "Store-wide offer" : c.scope === "CATEGORY" ? "Category offer" : "Product offer"}</p>
                      <h2 className="text-base font-extrabold leading-snug">{c.name}</h2>
                      <p className="text-sm text-ink-muted">{promoText(c)}. Applied automatically at checkout.</p>
                      <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-2">
                        <span className="text-2xs font-bold uppercase tracking-wider text-ink-muted">Ends in</span>
                        <Countdown to={c.endsAt} />
                      </div>
                    </article>
                  ))}
                </section>
              )}
              {banners.length > 0 && (
                <div className="mb-6 grid gap-3 md:grid-cols-2">
                  {banners.map((a) => (
                    <div key={a.id} className="card-flat flex items-center gap-4 bg-gradient-to-r from-brand/10 to-accent/10">
                      <div className="h-20 w-24 shrink-0 overflow-hidden rounded-control bg-elevated"><ProductImage product={{ name: a.headline, imageUrl: a.imageUrl }} /></div>
                      <div><p className="text-2xs font-bold uppercase text-warning">Sponsored</p><h2 className="font-bold">{a.headline}</h2><p className="text-sm text-ink-muted">{a.message}</p></div>
                    </div>
                  ))}
                </div>
              )}
              {offers.length === 0 ? <Empty message="No active promotions right now. Check back soon." action={<Link to="/shop" className="btn-primary btn-sm">Browse all products</Link>} /> : (
                <>
                  <p className="mb-3 text-sm text-ink-muted">{offers.length} product{offers.length === 1 ? "" : "s"} on offer</p>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                    {offers.map((p) => <ProductCard key={p.id} p={p} />)}
                  </div>
                </>
              )}
            </>
          );
        }}
      </Query>
    </>
  );
}
