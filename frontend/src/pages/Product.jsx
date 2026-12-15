import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Check, ChevronLeft, ChevronRight, Heart, Maximize2, Minus, Plus, Share2, ShieldCheck, ShoppingCart, Truck, Zap } from "lucide-react";
import { toast } from "sonner";
import { useApi, useAction } from "../lib/api";
import { catalogApi } from "../services";
import { money, percentOff, promoText, stockLabel, when } from "../lib/format";
import { Countdown, livePromotions } from "../components/FlashSale";
import { cart } from "../lib/cart";
import { recent, useRecent } from "../lib/client";
import { useAuth } from "../lib/auth";
import { useWishlistToggle } from "../lib/wishlist";
import { cn } from "../lib/cn";
import { Badge, Breadcrumbs, Empty, ErrorState, Loading, Modal } from "../components/ui";
import { ProductImage, RatingStars } from "../components/ProductImage";
import ProductCard, { addToCart } from "../components/ProductCard";
import { Form } from "../components/Form";
import FloatImage from "../components/FloatImage";

const CONDITION_TONE = { NEW: "blue", USED: "amber", REFURBISHED: "cyan" };

function setMeta(name, content) {
  let el = document.querySelector(`meta[property="${name}"], meta[name="${name}"]`);
  if (!el) { el = document.createElement("meta"); el.setAttribute(name.startsWith("og:") ? "property" : "name", name); document.head.appendChild(el); }
  el.setAttribute("content", content);
}

function Gallery({ product, images, index, setIndex, onZoom }) {
  const [zoom, setZoom] = useState({ on: false, x: 50, y: 50 });
  const current = images[index] ?? null;
  return (
    <div>
      <div className="group relative aspect-square overflow-hidden rounded-card border border-line bg-gradient-to-br from-elevated to-brand/5"
        onMouseMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); setZoom({ on: true, x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 }); }}
        onMouseLeave={() => setZoom({ on: false, x: 50, y: 50 })}>
        {current ? (
          <FloatImage className="h-full">
          <img src={current} alt={`${product.name} image ${index + 1}`} className="h-full w-full object-contain transition-transform duration-200"
            style={{ transformOrigin: `${zoom.x}% ${zoom.y}%`, transform: zoom.on ? "scale(1.9)" : "scale(1)" }} />
          </FloatImage>
        ) : <FloatImage className="h-full"><ProductImage product={product} priority /></FloatImage>}
        <button type="button" onClick={onZoom} aria-label="Open full-screen image viewer" className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full bg-card/90 text-ink shadow-e1 backdrop-blur transition hover:scale-105">
          <Maximize2 className="h-4 w-4" />
        </button>
        {percentOff(product.price, product.discountPrice) > 0 && (
          <span className="absolute left-3 top-3 rounded-full bg-danger px-2.5 py-1 text-xs font-bold text-white">Save {percentOff(product.price, product.discountPrice)}%</span>
        )}
      </div>
      {images.length > 1 && (
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Product images">
          {images.map((u, i) => (
            <button key={u} type="button" role="tab" aria-selected={i === index} aria-label={`Show image ${i + 1}`} onClick={() => setIndex(i)}
              className={cn("h-16 w-16 shrink-0 overflow-hidden rounded-control border-2 bg-elevated transition", i === index ? "border-brand" : "border-transparent opacity-70 hover:opacity-100")}>
              <img src={u} alt="" className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function Viewer({ product, images, start, onClose }) {
  const [i, setI] = useState(start);
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "ArrowRight") setI((n) => (n + 1) % images.length);
      if (e.key === "ArrowLeft") setI((n) => (n - 1 + images.length) % images.length);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [images.length]);
  return (
    <Modal title={product.name} onClose={onClose} size="xl">
      <div className="relative h-[60vh] overflow-hidden rounded-card bg-elevated">
        {images[i] ? <img src={images[i]} alt={`${product.name} enlarged view ${i + 1}`} className="h-full w-full object-contain" /> : <ProductImage product={product} />}
        {images.length > 1 && (
          <>
            <button type="button" aria-label="Previous image" onClick={() => setI((n) => (n - 1 + images.length) % images.length)} className="absolute left-3 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-card/90 shadow-e1"><ChevronLeft className="h-5 w-5" /></button>
            <button type="button" aria-label="Next image" onClick={() => setI((n) => (n + 1) % images.length)} className="absolute right-3 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-card/90 shadow-e1"><ChevronRight className="h-5 w-5" /></button>
          </>
        )}
      </div>
      <p className="mt-2 text-center text-xs text-ink-muted">Image {i + 1} of {Math.max(1, images.length)} · Use arrow keys to browse</p>
    </Modal>
  );
}

function Specs({ text }) {
  const rows = (text ?? "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (!rows.length) return null;
  const pairs = rows.map((l) => {
    const idx = l.indexOf(":");
    return idx > 0 ? [l.slice(0, idx).trim(), l.slice(idx + 1).trim()] : null;
  });
  const isTable = pairs.every(Boolean);
  return (
    <div className="overflow-hidden rounded-card border border-line">
      {isTable ? (
        <table className="w-full text-sm">
          <tbody>
            {pairs.map(([k, v], i) => (
              <tr key={k + i} className={i % 2 ? "bg-elevated/50" : "bg-card"}>
                <th scope="row" className="w-2/5 px-4 py-2.5 text-left font-semibold text-ink-muted">{k}</th>
                <td className="px-4 py-2.5">{v}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : <div className="whitespace-pre-line bg-card p-4 text-sm leading-relaxed">{text}</div>}
    </div>
  );
}

export default function Product() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const q = useApi(`/products/${id}`);
  const store = useApi("/public/store", null, { staleTime: 300_000 }).data;
  const { toggle, isWished } = useWishlistToggle();
  const review = useAction((v) => catalogApi.review(id, v));
  const [imgIndex, setImgIndex] = useState(0);
  const [viewer, setViewer] = useState(false);
  const [qty, setQty] = useState(1);
  const recentList = useRecent();

  const p = q.data;
  useEffect(() => {
    if (!p) return;
    recent.add(p);
    document.title = `${p.name} | BARAKA RWANDA`;
    setMeta("description", (p.description ?? `${p.name} at BARAKA RWANDA. ${money(p.discountPrice ?? p.price)}.`).slice(0, 158));
    setMeta("og:title", `${p.name} | BARAKA RWANDA`);
    setMeta("og:description", (p.description ?? `Buy ${p.name} at BARAKA RWANDA.`).slice(0, 158));
    if (p.imageUrl) setMeta("og:image", p.imageUrl);
    const script = document.createElement("script");
    script.type = "application/ld+json";
    script.text = JSON.stringify({
      "@context": "https://schema.org", "@type": "Product", name: p.name, sku: p.sku, description: p.description ?? undefined,
      image: [p.imageUrl, ...(p.images ?? []).map((i) => i.url)].filter(Boolean),
      brand: p.brand ? { "@type": "Brand", name: p.brand } : undefined,
      aggregateRating: p.rating != null ? { "@type": "AggregateRating", ratingValue: p.rating, reviewCount: Math.max(1, p.reviews?.length ?? 1) } : undefined,
      offers: { "@type": "Offer", priceCurrency: "RWF", price: Number(p.discountPrice ?? p.price), availability: Number(p.available) > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock" },
    });
    document.head.appendChild(script);
    return () => { script.remove(); document.title = "BARAKA RWANDA | Electronics & Digital Services"; };
  }, [p]);
  useEffect(() => { window.scrollTo({ top: 0, behavior: "auto" }); setImgIndex(0); setQty(1); }, [id]);

  const images = useMemo(() => (p ? [p.imageUrl, ...(p.images ?? []).map((i) => i.url)].filter(Boolean) : []), [p]);

  if (q.isPending) return <Loading label="Loading product" />;
  if (q.isError) {
    const notFound = q.error?.response?.status === 404;
    return <ErrorState message={notFound ? "This product is no longer available." : "We could not load this product."} retry={notFound ? undefined : q.refetch} />;
  }

  const stock = stockLabel(p.available);
  const off = percentOff(p.price, p.discountPrice);
  const zones = store?.zones ?? [];
  const minFee = zones.length ? Math.min(...zones.map((z) => Number(z.fee))) : null;
  const minEta = zones.length ? Math.min(...zones.map((z) => Number(z.etaDays))) : null;
  const codAvailable = zones.some((z) => z.codAllowed);
  const timedOffer = livePromotions(store?.promotions).filter((x) => x.scope === "ALL" && x.endsAt).sort((a, b) => new Date(a.endsAt) - new Date(b.endsAt))[0];
  const reviews = p.reviews ?? [];
  const breakdown = [5, 4, 3, 2, 1].map((star) => ({ star, count: reviews.filter((r) => r.rating === star).length }));
  const related = p.related ?? [];

  const share = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) await navigator.share({ title: p.name, url });
      else { await navigator.clipboard.writeText(url); toast.success("Link copied to clipboard"); }
    } catch { /* user cancelled */ }
  };

  const buyNow = () => { if (cart.add(p, qty)) { navigate("/checkout"); } else toast.error("This item is out of stock"); };

  return (
    <div className="pb-20 lg:pb-0">
      <Breadcrumbs items={[{ label: "Home", to: "/" }, { label: "Shop", to: "/shop" }, ...(p.category ? [{ label: p.category, to: `/shop?q=${encodeURIComponent(p.category)}` }] : []), { label: p.name }]} />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] xl:gap-10">
        <div className="lg:sticky lg:top-32 lg:self-start">
          <Gallery product={p} images={images} index={imgIndex} setIndex={setImgIndex} onZoom={() => setViewer(true)} />
        </div>

        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge value={p.condition} tone={CONDITION_TONE[p.condition] ?? "grey"} />
            {p.brand && <span className="chip">{p.brand}</span>}
            {off > 0 && <span className="chip border-danger/30 text-danger">-{off}% offer</span>}
          </div>
          <h1 className="mt-2 text-2xl font-extrabold leading-tight tracking-tight md:text-3xl">{p.name}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            {p.rating != null ? <RatingStars value={p.rating} count={reviews.length || undefined} size="md" /> : <a href="#reviews" className="text-xs font-semibold text-brand hover:underline">Be the first to review</a>}
            <a href="#reviews" className="text-xs text-ink-muted hover:underline">{reviews.length} review{reviews.length === 1 ? "" : "s"}</a>
            <span className={cn("text-xs font-bold", stock.tone === "danger" ? "text-danger" : stock.tone === "warning" ? "text-warning" : "text-success")}>{stock.text}</span>
          </div>

          <div className="mt-4 flex flex-wrap items-end gap-3">
            <span className="text-3xl font-extrabold tracking-tight md:text-4xl">{money(p.discountPrice ?? p.price)}</span>
            {p.discountPrice != null && <span className="pb-1"><s className="text-base text-ink-muted">{money(p.price)}</s><span className="ml-2 rounded-full bg-danger/10 px-2 py-0.5 text-xs font-bold text-danger">You save {money(p.price - p.discountPrice)}</span></span>}
          </div>
          <p className="mt-1 text-xs text-ink-muted">VAT included where applicable · SKU {p.sku}</p>

          <ul className="mt-4 grid gap-2 text-sm sm:grid-cols-2">
            <li className="flex items-center gap-2 rounded-control bg-elevated px-3 py-2"><ShieldCheck className="h-4 w-4 text-success" />{p.warrantyMonths > 0 ? `${p.warrantyMonths}-month warranty` : "No warranty on this item"}</li>
            <li className="flex items-center gap-2 rounded-control bg-elevated px-3 py-2"><Truck className="h-4 w-4 text-brand" />{minFee != null ? `Delivery from ${money(minFee)}${minEta != null ? ` · ${minEta}–${minEta + 1} days` : ""}` : "Delivery or store pickup"}</li>
          </ul>

          {timedOffer && (
            <div className="mt-4 rounded-card border border-accent/40 bg-accent/10 p-3">
              <p className="flex flex-wrap items-center gap-2 text-sm font-bold text-ink"><Zap className="h-4 w-4 text-brand" />{timedOffer.name}</p>
              <p className="mt-0.5 text-xs text-ink-muted">{promoText(timedOffer)}. Applied automatically at checkout.</p>
              <Countdown to={timedOffer.endsAt} className="mt-2" />
            </div>
          )}

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <div className="flex items-center rounded-control border border-line bg-card">
              <button type="button" className="btn-icon h-11 w-11" aria-label="Decrease quantity" disabled={!stock.inStock} onClick={() => setQty((n) => Math.max(1, n - 1))}><Minus className="h-4 w-4" /></button>
              <span className="w-10 text-center text-sm font-bold" aria-live="polite">{qty}</span>
              <button type="button" className="btn-icon h-11 w-11" aria-label="Increase quantity" disabled={!stock.inStock} onClick={() => setQty((n) => Math.min(Number(p.available) || 99, n + 1))}><Plus className="h-4 w-4" /></button>
            </div>
            <button type="button" className="btn-primary h-11 flex-1" disabled={!stock.inStock} onClick={() => addToCart(p, qty)}><ShoppingCart className="h-4 w-4" />{stock.inStock ? "Add to cart" : "Out of stock"}</button>
            <button type="button" className={cn("btn-icon h-11 w-11 border border-line", isWished(p.id) && "text-danger")} aria-label={isWished(p.id) ? "Remove from wishlist" : "Add to wishlist"} aria-pressed={isWished(p.id)} onClick={() => toggle(p)}>
              <Heart className={cn("h-[18px] w-[18px]", isWished(p.id) && "fill-current")} />
            </button>
            <button type="button" className="btn-icon h-11 w-11 border border-line" aria-label="Share this product" onClick={share}><Share2 className="h-[18px] w-[18px]" /></button>
          </div>
          <div className="mt-2.5 flex flex-wrap gap-2.5">
            <button type="button" className="btn-secondary h-11 flex-1" disabled={!stock.inStock} onClick={buyNow}>Buy now</button>
            {!stock.inStock && <Link to="/support" className="btn-outline h-11 flex-1">Notify me when available</Link>}
          </div>

          <div className="mt-5 rounded-card border border-line/80 bg-card p-4">
            <p className="text-2xs font-bold uppercase tracking-wide text-ink-muted">Payment options</p>
            <div className="mt-2 flex flex-wrap gap-1.5 text-xs font-semibold">
              {["MTN Mobile Money", "Airtel Money", "Bank transfer", "Card", ...(codAvailable ? ["Cash on delivery"] : [])].map((m) => <span key={m} className="rounded-control bg-elevated px-2.5 py-1.5">{m}</span>)}
            </div>
            <p className="mt-2 text-2xs text-ink-muted">Available methods depend on your delivery zone. Cash at the store is always possible on pickup.</p>
          </div>
        </div>
      </div>

      <div className="mt-10 grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="space-y-8">
          <section>
            <h2 className="h2">Description</h2>
            <div className="card whitespace-pre-line text-sm leading-relaxed text-ink-muted">{p.description || "No description provided for this product yet."}</div>
          </section>
          {p.specifications && (
            <section>
              <h2 className="h2">Technical specifications</h2>
              <Specs text={p.specifications} />
            </section>
          )}
          <section id="reviews" className="scroll-mt-36">
            <h2 className="h2">Customer reviews</h2>
            <div className="grid gap-4 md:grid-cols-[15rem_1fr]">
              <div className="card-flat h-fit text-center">
                <p className="text-4xl font-extrabold">{p.rating != null ? Number(p.rating).toFixed(1) : "—"}</p>
                <RatingStars value={p.rating ?? 0} size="md" className="mt-1 justify-center" />
                <p className="mt-1 text-xs text-ink-muted">{reviews.length} review{reviews.length === 1 ? "" : "s"}</p>
                <div className="mt-3 space-y-1.5 text-left">
                  {breakdown.map(({ star, count }) => (
                    <div key={star} className="flex items-center gap-2 text-2xs">
                      <span className="w-6 text-ink-muted">{star}★</span>
                      <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-elevated"><span className="block h-full rounded-full bg-warning" style={{ width: `${reviews.length ? (count / reviews.length) * 100 : 0}%` }} /></span>
                      <span className="w-4 text-right text-ink-muted">{count}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="space-y-3">
                {reviews.length === 0 ? <Empty message="No reviews yet. Reviews come from customers who received this product." /> : (
                  <ul className="space-y-2.5">
                    {reviews.map((r, i) => (
                      <li key={i} className="card-flat text-sm">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="flex items-center gap-2 font-bold"><span className="grid h-7 w-7 place-items-center rounded-full bg-brand/10 text-xs text-brand">{r.author?.[0] ?? "C"}</span>{r.author}</span>
                          <span className="flex items-center gap-2"><RatingStars value={r.rating} /><span className="text-2xs text-ink-muted">{when(r.createdAt)}</span></span>
                        </div>
                        {r.comment && <p className="mt-2 text-ink-muted">{r.comment}</p>}
                      </li>
                    ))}
                  </ul>
                )}
                {user ? (
                  <div className="card-flat">
                    <p className="mb-3 text-sm font-bold">Write a review</p>
                    <p className="mb-3 text-xs text-ink-muted">You can review a product after it has been delivered to you.</p>
                    <Form action={review} submitLabel="Post review" onSubmit={(v) => review.mutate(v)} fields={[
                      { name: "rating", type: "select", numeric: true, required: true, wide: true, label: "Your rating", options: ["5", "4", "3", "2", "1"].map((v) => ({ value: v, label: `${v} star${v === "1" ? "" : "s"}` })) },
                      { name: "comment", type: "textarea", label: "Your review" },
                    ]} />
                  </div>
                ) : <p className="text-sm"><Link to="/login" className="link">Sign in</Link> to write a review.</p>}
              </div>
            </div>
          </section>
        </div>

        <aside className="space-y-3 lg:sticky lg:top-32 lg:h-fit">
          <div className="card-flat text-sm">
            <h3 className="flex items-center gap-2 font-bold"><ShieldCheck className="h-4 w-4 text-success" />Warranty</h3>
            <p className="mt-1 text-ink-muted">{p.warrantyMonths > 0 ? `This product includes a ${p.warrantyMonths}-month warranty. Keep your receipt or invoice.` : "This product is sold without a warranty. Ask support about repair options."}</p>
            <Link to="/support" className="link mt-2 inline-block text-xs">Check warranty status</Link>
          </div>
          <div className="card-flat text-sm">
            <h3 className="flex items-center gap-2 font-bold"><Truck className="h-4 w-4 text-brand" />Delivery</h3>
            <p className="mt-1 text-ink-muted">{minFee != null ? `Delivery starts at ${money(minFee)}. ${codAvailable ? "Cash on delivery is available in some zones." : "Pickup or prepayment at checkout."}` : "Delivery options are shown at checkout."}</p>
          </div>
          <div className="card-flat text-sm">
            <h3 className="flex items-center gap-2 font-bold"><Check className="h-4 w-4 text-brand" />Buy with confidence</h3>
            <ul className="mt-2 space-y-1.5 text-ink-muted">
              <li>• Stock availability shown is real</li>
              <li>• Order tracking and delivery code</li>
              <li>• After-sales help and repairs</li>
            </ul>
          </div>
        </aside>
      </div>

      {related.length > 0 && (
        <section className="section">
          <h2 className="mb-3 text-xl font-extrabold tracking-tight md:text-2xl">Related products</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">{related.map((r) => <ProductCard key={r.id} p={r} />)}</div>
        </section>
      )}

      {recentList.filter((x) => x.id !== p.id).length > 0 && (
        <section className="section">
          <h2 className="mb-3 text-xl font-extrabold tracking-tight md:text-2xl">Recently viewed</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">{recentList.filter((x) => x.id !== p.id).slice(0, 4).map((r) => <ProductCard key={r.id} p={r} />)}</div>
        </section>
      )}

      {/* Sticky mobile add-to-cart bar */}
      <div className="fixed inset-x-0 bottom-[3.6rem] z-header border-t border-line bg-card/95 px-4 py-2.5 backdrop-blur lg:hidden" style={{ paddingBottom: "max(0.625rem, env(safe-area-inset-bottom))" }}>
        <div className="mx-auto flex max-w-2xl items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-ink-muted">{p.name}</p>
            <p className="text-base font-extrabold leading-tight">{money(p.discountPrice ?? p.price)}</p>
          </div>
          <button type="button" className="btn-primary" disabled={!stock.inStock} onClick={() => addToCart(p, qty)}><ShoppingCart className="h-4 w-4" />{stock.inStock ? "Add to cart" : "Out of stock"}</button>
        </div>
      </div>

      {viewer && <Viewer product={p} images={images} start={imgIndex} onClose={() => setViewer(false)} />}
    </div>
  );
}
