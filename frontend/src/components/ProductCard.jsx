import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Bell, Eye, Heart, Minus, Plus, ShieldCheck, ShoppingCart, Star } from "lucide-react";
import { toast } from "sonner";
import { cart, cartDrawer } from "../lib/cart";
import { compare, useCompare } from "../lib/client";
import { money, percentOff, stockLabel } from "../lib/format";
import { useCalmMotion } from "../lib/theme";
import { useApi } from "../lib/api";
import { useWishlistToggle } from "../lib/wishlist";
import { cn } from "../lib/cn";
import { Badge, Modal, Query } from "./ui";
import { ProductImage, RatingStars } from "./ProductImage";

const CONDITION_TONE = { NEW: "blue", USED: "amber", REFURBISHED: "cyan" };

export function addToCart(product, quantity = 1) {
  if (cart.add(product, quantity)) {
    toast.success(`${product.name} added to cart`, { description: money(product.discountPrice ?? product.price) });
    cartDrawer.open();
    return true;
  }
  toast.error("This item is out of stock");
  return false;
}

/** Premium card used across the shop, homepage, wishlist, compare and quick view. */
export default function ProductCard({ p, product, variant = "grid", priority = false }) {
  const item = product ?? p;
  const calm = useCalmMotion();
  const ref = useRef(null);
  const { toggle, isWished } = useWishlistToggle();
  const { has, toggle: toggleCompare, ids } = useCompare();
  const [quick, setQuick] = useState(false);
  const stock = stockLabel(item.available);
  const off = percentOff(item.price, item.discountPrice);

  const tilt = (e) => {
    if (calm || variant !== "grid" || !ref.current) return;
    const r = ref.current.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    ref.current.style.transform = `perspective(900px) rotateX(${(-y * 4).toFixed(2)}deg) rotateY(${(x * 4).toFixed(2)}deg) translateY(-4px)`;
  };
  const untilt = () => { if (ref.current) ref.current.style.transform = ""; };

  const wishBtn = (
    <button type="button" aria-label={isWished(item.id) ? `Remove ${item.name} from wishlist` : `Add ${item.name} to wishlist`} aria-pressed={isWished(item.id)}
      onClick={(e) => { e.preventDefault(); e.stopPropagation(); toggle(item); }}
      className={cn("z-10 grid h-8 w-8 place-items-center rounded-full border border-line/80 bg-card/95 shadow-e1 backdrop-blur transition hover:scale-105", isWished(item.id) ? "text-danger" : "text-ink-muted hover:text-danger")}>
      <Heart className={cn("h-4 w-4", isWished(item.id) && "fill-current")} />
    </button>
  );

  const compareBox = (
    <label className="flex cursor-pointer items-center gap-1.5 text-2xs font-semibold text-ink-muted" onClick={(e) => e.stopPropagation()}>
      <input type="checkbox" className="h-3.5 w-3.5 accent-brand" checked={has(item.id)} disabled={!has(item.id) && ids.length >= 4}
        onChange={() => { if (!has(item.id) && ids.length >= 4) { toast.info("You can compare up to 4 products"); return; } toggleCompare(item.id); }} />
      Compare
    </label>
  );

  if (variant === "row") {
    return (
      <article className="card-flat flex gap-3 p-3 transition hover:shadow-e2">
        <Link to={`/product/${item.id}`} className="relative block h-24 w-24 shrink-0 overflow-hidden rounded-control bg-elevated">
          <ProductImage product={item} className="transition duration-300 hover:scale-105" />
        </Link>
        <div className="flex min-w-0 flex-1 flex-col">
          <p className="truncate text-2xs font-semibold uppercase tracking-wide text-ink-muted">{item.brand || item.category}</p>
          <Link to={`/product/${item.id}`} className="line-clamp-2 text-sm font-semibold hover:text-brand">{item.name}</Link>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <span className="font-bold">{money(item.discountPrice ?? item.price)}</span>
            {item.discountPrice != null && <s className="text-xs text-ink-muted">{money(item.price)}</s>}
            {!stock.inStock && <Badge value="OUT OF STOCK" />}
          </div>
          <div className="mt-auto flex items-center gap-2 pt-1">
            <button type="button" className="btn-primary btn-sm" disabled={!stock.inStock} onClick={() => addToCart(item)}><ShoppingCart className="h-3.5 w-3.5" />Add</button>
            {wishBtn}
          </div>
        </div>
      </article>
    );
  }

  return (
    <>
      <motion.article ref={ref} onMouseMove={tilt} onMouseLeave={untilt}
        initial={{ opacity: 0, y: 10 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.05 }} transition={{ duration: 0.35 }}
        className="group relative flex flex-col overflow-hidden rounded-card border border-line/80 bg-card shadow-e1 transition-all duration-300 [transform-style:preserve-3d] hover:-translate-y-1 hover:shadow-e2">
        <div className="relative aspect-square overflow-hidden bg-elevated">
          <Link to={`/product/${item.id}`} aria-label={item.name} className="block h-full w-full">
            <ProductImage product={item} priority={priority} className="transition duration-500 ease-out group-hover:scale-[1.06]" />
          </Link>
          <div className="absolute left-2.5 top-2.5 flex flex-col items-start gap-1">
            <Badge value={item.condition} tone={CONDITION_TONE[item.condition] ?? "grey"} />
            {off > 0 && <span className="rounded-full bg-ink px-2 py-0.5 text-2xs font-extrabold text-white shadow">-{off}%</span>}
          </div>
          <div className="absolute right-2.5 top-2.5">{wishBtn}</div>
          <div className="absolute inset-x-2.5 bottom-2.5 flex translate-y-2 items-center justify-between gap-2 opacity-0 transition duration-200 group-hover:translate-y-0 group-hover:opacity-100 group-focus-within:translate-y-0 group-focus-within:opacity-100">
            <button type="button" className="btn-secondary btn-sm grow shadow-e2" onClick={() => setQuick(true)}><Eye className="h-3.5 w-3.5" />Quick view</button>
            <span className="rounded-control border border-line bg-card px-2 py-1.5 shadow-e1">{compareBox}</span>
          </div>
        </div>

        <div className="flex flex-1 flex-col gap-1 p-4">
          <p className="truncate text-2xs font-semibold uppercase tracking-wide text-ink-muted">{item.brand || item.category}</p>
          <Link to={`/product/${item.id}`} className="line-clamp-2 text-sm font-bold leading-snug hover:text-brand">{item.name}</Link>
          <div className="flex items-center justify-between gap-1">
            {item.rating != null ? <RatingStars value={item.rating} /> : <span className="text-2xs text-ink-muted">No reviews yet</span>}
            <span className={cn("text-2xs font-semibold", stock.tone === "danger" ? "text-danger" : stock.tone === "warning" ? "text-warning" : "text-success")}>{stock.inStock ? "●" : "○"} {stock.text}</span>
          </div>
          <div className="mt-1 flex flex-wrap items-baseline gap-x-2">
            <span className="text-base font-extrabold tracking-tight">{money(item.discountPrice ?? item.price)}</span>
            {item.discountPrice != null && <s className="text-xs text-ink-muted">{money(item.price)}</s>}
          </div>
          {item.warrantyMonths > 0 && (
            <p className="flex items-center gap-1 text-2xs text-ink-muted"><ShieldCheck className="h-3.5 w-3.5 text-success" />{item.warrantyMonths}-month warranty</p>
          )}
          <div className="mt-auto pt-2">
            {stock.inStock ? (
              <button type="button" className="btn-primary btn-sm w-full" onClick={() => addToCart(item)}><ShoppingCart className="h-3.5 w-3.5" />Add to cart</button>
            ) : (
              <Link to="/support" className="btn-outline btn-sm w-full"><Bell className="h-3.5 w-3.5" />Notify me</Link>
            )}
          </div>
        </div>
      </motion.article>
      {quick && <QuickView id={item.id} fallback={item} onClose={() => setQuick(false)} />}
    </>
  );
}

export const ProductGrid = ({ products, variant = "grid" }) => (
  <div className={variant === "row" ? "grid gap-3" : "grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4"}>
    {products.map((p, i) => <ProductCard key={p.id} p={p} variant={variant} priority={i < 4} />)}
  </div>
);

/** Modal with live product data, quantity selector and add-to-cart. */
export function QuickView({ id, fallback, onClose }) {
  const q = useApi(`/products/${id}`);
  const [qty, setQty] = useState(1);
  const { toggle, isWished } = useWishlistToggle();
  return (
    <Modal title="Quick view" onClose={onClose} size="lg">
      <Query q={q} skeleton={<div className="space-y-3"><div className="skeleton h-48 w-full" /><div className="skeleton h-4 w-2/3" /></div>}>
        {(p) => {
          const product = { ...fallback, ...p };
          const stock = stockLabel(product.available);
          return (
            <div className="grid gap-5 sm:grid-cols-2">
              <div className="aspect-square overflow-hidden rounded-card bg-elevated">
                <ProductImage product={product} priority />
              </div>
              <div className="flex flex-col gap-2">
                <p className="text-2xs font-semibold uppercase tracking-wide text-ink-muted">{product.category}{product.brand ? ` · ${product.brand}` : ""}</p>
                <h3 className="text-lg font-bold leading-snug">{product.name}</h3>
                <div className="flex items-center gap-2"><RatingStars value={product.rating} /><Badge value={product.condition} /><span className="text-xs text-ink-muted">{stock.text}</span></div>
                <p className="text-2xl font-extrabold">{money(product.discountPrice ?? product.price)} {product.discountPrice != null && <s className="text-sm font-normal text-ink-muted">{money(product.price)}</s>}</p>
                {product.description && <p className="line-clamp-3 text-sm text-ink-muted">{product.description}</p>}
                <div className="mt-2 flex items-center gap-2">
                  <div className="flex items-center rounded-control border border-line">
                    <button type="button" className="btn-icon h-9 w-9" aria-label="Decrease quantity" onClick={() => setQty((n) => Math.max(1, n - 1))}><Minus className="h-4 w-4" /></button>
                    <span className="w-8 text-center text-sm font-bold" aria-live="polite">{qty}</span>
                    <button type="button" className="btn-icon h-9 w-9" aria-label="Increase quantity" onClick={() => setQty((n) => Math.min(stock.inStock ? (Number(product.available) || 99) : 1, n + 1))}><Plus className="h-4 w-4" /></button>
                  </div>
                  <button type="button" className={cn("btn-icon border border-line", isWished(product.id) && "text-danger")} aria-label="Toggle wishlist" onClick={() => toggle(product)}><Heart className={cn("h-4 w-4", isWished(product.id) && "fill-current")} /></button>
                </div>
                <div className="mt-auto flex flex-wrap gap-2 pt-2">
                  <button type="button" className="btn-primary flex-1" disabled={!stock.inStock} onClick={() => { if (addToCart(product, qty)) onClose(); }}><ShoppingCart className="h-4 w-4" />Add to cart</button>
                  <Link to={`/product/${product.id}`} className="btn-outline" onClick={onClose}>Full details</Link>
                </div>
              </div>
            </div>
          );
        }}
      </Query>
    </Modal>
  );
}

export { Star, compare };
