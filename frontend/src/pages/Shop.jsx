import { useParams, useSearchParams, Link } from "react-router-dom";
import { useState } from "react";
import { Heart, Package } from "lucide-react";
import { api, useApi, useAction } from "../lib/api";
import { money, when } from "../lib/format";
import { cart } from "../lib/cart";
import { useAuth } from "../lib/auth";
import { Alert, Badge, Empty, Pager, Query } from "../components/ui";
import { ProductGrid } from "../components/ProductCard";
import { Form } from "../components/Form";

export function Shop() {
  const [params, setParams] = useSearchParams();
  const store = useApi("/public/store").data;
  const page = Number(params.get("page") ?? 0);
  const q = useApi("/products", Object.fromEntries(params), { placeholderData: (prev) => prev });
  const set = (k, v) => {
    const next = new URLSearchParams(params);
    if (v === "" || v === false) next.delete(k); else next.set(k, v);
    if (k !== "page") next.delete("page");
    setParams(next, { replace: true });
  };
  const select = (name, label, options, any = "All") => (
    <label className="text-xs font-semibold text-slate-600">{label}
      <select className="input mt-1" value={params.get(name) ?? ""} onChange={(e) => set(name, e.target.value)}>
        <option value="">{any}</option>{options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </label>
  );
  return (
    <>
      <h1 className="h1 mb-3">Shop</h1>
      <div className="card mb-4 grid grid-cols-2 gap-3 md:grid-cols-4 lg:grid-cols-7">
        {select("category", "Category", store?.categories.map((c) => [c.id, c.name]) ?? [])}
        {select("brand", "Brand", store?.brands.map((b) => [b.id, b.name]) ?? [])}
        {select("condition", "Condition", [["NEW", "New"], ["USED", "Used"], ["REFURBISHED", "Refurbished"]])}
        {select("maxPrice", "Budget", [10000, 50000, 150000, 300000, 600000].map((v) => [v, `Under ${money(v)}`]))}
        {select("minRating", "Rating", [[4, "4 stars and up"], [3, "3 stars and up"]])}
        {select("sort", "Sort", [["price_asc", "Price: low to high"], ["price_desc", "Price: high to low"], ["name", "Name"]], "Newest")}
        <label className="flex items-end gap-2 pb-2 text-sm"><input type="checkbox" checked={params.get("inStock") === "true"} onChange={(e) => set("inStock", e.target.checked)} /> In stock</label>
      </div>
      <Query q={q}>{(d) => d.items.length === 0 ? <Empty message="No products match these filters." /> : <><ProductGrid products={d.items} /><Pager data={d} page={page} setPage={(p) => set("page", String(p))} /></>}</Query>
    </>
  );
}

export function Product() {
  const { id } = useParams();
  const { user } = useAuth();
  const q = useApi(`/products/${id}`);
  const [image, setImage] = useState(null);
  const wish = useAction(() => api.put(`/wishlist/${id}`));
  const review = useAction((v) => api.post(`/products/${id}/reviews`, v));
  return (
    <Query q={q}>{(p) => {
      const images = [p.imageUrl, ...p.images.map((i) => i.url)].filter(Boolean);
      const shown = images.includes(image) ? image : images[0];
      const sold = Number(p.available) < 1;
      return (
        <>
          <div className="grid gap-5 md:grid-cols-2">
            <div>
              <div className="group relative aspect-square overflow-hidden rounded-card border bg-gradient-to-br from-slate-100 to-blue-50">
                {shown ? <img src={shown} alt={p.name} className="h-full w-full object-contain transition duration-300 group-hover:scale-150" />
                  : <Package className="absolute inset-0 m-auto h-24 w-24 text-slate-300" aria-label="No photo yet" />}
              </div>
              {images.length > 1 && <div className="mt-2 flex gap-2">{images.map((u) => <button key={u} onClick={() => setImage(u)} aria-label="Show image" className="h-16 w-16 overflow-hidden rounded border"><img src={u} alt="" className="h-full w-full object-cover" /></button>)}</div>}
            </div>
            <div className="space-y-3">
              <p className="text-sm text-slate-500">{p.category}{p.brand && ` - ${p.brand}`}</p>
              <h1 className="h1">{p.name}</h1>
              <div className="flex gap-2"><Badge value={p.condition} /><Badge value={sold ? "Out of stock" : `${p.available} in stock`} tone={sold ? "red" : "green"} /></div>
              <p className="text-3xl font-extrabold">{money(p.discountPrice ?? p.price)} {p.discountPrice != null && <s className="text-base font-normal text-slate-400">{money(p.price)}</s>}</p>
              <p className="text-sm">{p.warrantyMonths > 0 ? `${p.warrantyMonths}-month warranty` : "No warranty on this item"} - SKU {p.sku}</p>
              <p className="whitespace-pre-line text-sm text-slate-700">{p.description}</p>
              {p.specifications && <div className="card whitespace-pre-line text-sm"><h2 className="font-bold">Specifications</h2>{p.specifications}</div>}
              <div className="flex flex-wrap gap-2">
                <button className="btn-primary" disabled={sold} onClick={() => cart.add(p)}>Add to cart</button>
                <Link className={`btn-ghost ${sold ? "pointer-events-none opacity-50" : ""}`} to="/checkout" onClick={() => cart.add(p)}>Buy now</Link>
                {user && <button className="btn-ghost" onClick={() => wish.mutate()}><Heart className="h-4 w-4" /> Wishlist</button>}
              </div>
              <Alert action={wish} />
            </div>
          </div>
          <section className="mt-6"><h2 className="h2">Reviews</h2>
            {p.reviews.length === 0 ? <Empty message="No reviews yet." /> : <div className="space-y-2">{p.reviews.map((r, i) => <div key={i} className="card text-sm"><b>{r.author}</b> - {r.rating}/5 <span className="text-slate-400">{when(r.createdAt)}</span><p>{r.comment}</p></div>)}</div>}
            {user && <div className="card mt-3 max-w-lg"><p className="mb-2 text-xs text-slate-500">You can review a product after it has been delivered to you.</p>
              <Form action={review} submitLabel="Post review" onSubmit={(v) => review.mutate(v)} fields={[{ name: "rating", type: "select", numeric: true, required: true, options: ["5", "4", "3", "2", "1"].map((v) => ({ value: v, label: `${v} stars` })) }, { name: "comment", type: "textarea" }]} /></div>}
          </section>
          {p.related.length > 0 && <section className="mt-6"><h2 className="h2">Related products</h2><ProductGrid products={p.related} /></section>}
        </>
      );
    }}</Query>
  );
}

export function Wishlist() {
  const q = useApi("/wishlist");
  const remove = useAction((id) => api.del(`/wishlist/${id}`));
  return (
    <><h1 className="h1 mb-3">Wishlist</h1>
      <Query q={q}>{(list) => list.length === 0 ? <Empty message="Your wishlist is empty." /> : (
        <><ProductGrid products={list} /><div className="mt-3 flex flex-wrap gap-2">{list.map((p) => <button key={p.id} className="btn-danger btn-sm" onClick={() => remove.mutate(p.id)}>Remove {p.name}</button>)}</div></>
      )}</Query></>
  );
}
