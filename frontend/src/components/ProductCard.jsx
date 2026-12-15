import { Link } from "react-router-dom";
import { Package, Star } from "lucide-react";
import { money } from "../lib/format";
import { cart } from "../lib/cart";
import { Badge } from "./ui";

export default function ProductCard({ p }) {
  const sold = Number(p.available) < 1;
  return (
    <article className="group flex flex-col overflow-hidden rounded-card border border-slate-200 bg-white shadow-card transition hover:-translate-y-1 hover:shadow-lift">
      <Link to={`/product/${p.id}`} className="relative block aspect-square overflow-hidden bg-gradient-to-br from-slate-100 to-blue-50">
        {p.imageUrl ? <img src={p.imageUrl} alt={p.name} loading="lazy" className="h-full w-full object-cover transition duration-300 group-hover:scale-105" />
          : <Package className="absolute inset-0 m-auto h-14 w-14 text-slate-300" aria-hidden="true" />}
        <span className="absolute left-2 top-2"><Badge value={p.condition} tone={p.condition === "NEW" ? "blue" : "amber"} /></span>
        {p.discountPrice != null && <span className="absolute right-2 top-2 rounded-full bg-promo px-2 py-0.5 text-xs font-bold text-white">Offer</span>}
      </Link>
      <div className="flex flex-1 flex-col gap-1 p-3">
        <p className="text-xs text-slate-500">{p.brand || p.category}</p>
        <Link to={`/product/${p.id}`} className="line-clamp-2 text-sm font-semibold hover:text-brand">{p.name}</Link>
        {p.rating != null && <p className="flex items-center gap-1 text-xs"><Star className="h-3 w-3 fill-amber-400 text-amber-400" />{p.rating}</p>}
        <p className="mt-auto font-bold">{money(p.discountPrice ?? p.price)} {p.discountPrice != null && <s className="text-xs font-normal text-slate-400">{money(p.price)}</s>}</p>
        <p className="text-xs text-slate-500">{p.warrantyMonths > 0 ? `${p.warrantyMonths}-month warranty` : "No warranty"}</p>
        <button className="btn-primary btn-sm mt-1" disabled={sold} onClick={() => cart.add(p)}>{sold ? "Out of stock" : "Add to cart"}</button>
      </div>
    </article>
  );
}
export const ProductGrid = ({ products }) => <div className="grid grid-cols-2 gap-3 md:grid-cols-4">{products.map((p) => <ProductCard key={p.id} p={p} />)}</div>;
