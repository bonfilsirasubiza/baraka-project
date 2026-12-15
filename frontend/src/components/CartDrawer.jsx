import { Link } from "react-router-dom";
import { Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import { cart, useCart, useCartDrawer } from "../lib/cart";
import { money } from "../lib/format";
import { Drawer, Empty } from "./ui";
import { ProductImage } from "./ProductImage";

/** Slide-in cart with quantity controls, save for later and subtotal. */
export default function CartDrawer() {
  const { open, hide } = useCartDrawer();
  const { items, saved, total, count } = useCart();
  return (
    <Drawer open={open} onClose={hide} title={`Your cart${count ? ` (${count})` : ""}`}
      footer={items.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center justify-between text-sm">
            <span className="text-ink-muted">Subtotal</span>
            <strong className="text-lg">{money(total)}</strong>
          </div>
          <p className="text-2xs text-ink-muted">Delivery, discounts and taxes are confirmed at checkout.</p>
          <div className="grid grid-cols-2 gap-2">
            <Link to="/cart" className="btn-outline" onClick={hide}>View cart</Link>
            <Link to="/checkout" className="btn-primary" onClick={hide}>Checkout</Link>
          </div>
        </div>
      )}>
      {items.length === 0 ? (
        <Empty message="Your cart is empty. Add something you like." icon={ShoppingBag} action={<Link to="/shop" className="btn-primary btn-sm" onClick={hide}>Browse products</Link>} />
      ) : (
        <ul className="space-y-3">
          {items.map((i) => (
            <li key={i.productId} className="flex gap-3 rounded-card border border-line/80 p-2.5">
              <Link to={`/product/${i.productId}`} onClick={hide} className="h-16 w-16 shrink-0 overflow-hidden rounded-control bg-elevated">
                <ProductImage product={{ name: i.name, category: i.category, imageUrl: i.image }} />
              </Link>
              <div className="min-w-0 flex-1">
                <Link to={`/product/${i.productId}`} onClick={hide} className="line-clamp-2 text-sm font-semibold hover:text-brand">{i.name}</Link>
                <p className="text-xs text-ink-muted">{money(i.price)} each</p>
                <div className="mt-1.5 flex items-center justify-between gap-2">
                  <div className="flex items-center rounded-control border border-line">
                    <button type="button" className="btn-icon h-7 w-7" aria-label={`Decrease ${i.name}`} onClick={() => cart.setQuantity(i.productId, i.quantity - 1)}><Minus className="h-3.5 w-3.5" /></button>
                    <span className="w-7 text-center text-xs font-bold">{i.quantity}</span>
                    <button type="button" className="btn-icon h-7 w-7" aria-label={`Increase ${i.name}`} onClick={() => cart.setQuantity(i.productId, i.quantity + 1)}><Plus className="h-3.5 w-3.5" /></button>
                  </div>
                  <strong className="text-sm">{money(i.price * i.quantity)}</strong>
                </div>
                <div className="mt-1.5 flex gap-3 text-2xs font-semibold">
                  <button type="button" className="text-ink-muted hover:text-brand" onClick={() => cart.moveToSaved(i.productId)}>Save for later</button>
                  <button type="button" className="flex items-center gap-1 text-danger hover:underline" onClick={() => cart.remove(i.productId)}><Trash2 className="h-3 w-3" />Remove</button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
      {saved.length > 0 && (
        <section className="mt-6">
          <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-ink-muted">Saved for later ({saved.length})</h3>
          <ul className="space-y-2">
            {saved.map((i) => (
              <li key={i.productId} className="flex items-center gap-2 rounded-control bg-elevated p-2 text-sm">
                <span className="min-w-0 flex-1 truncate font-semibold">{i.name}</span>
                <button type="button" className="text-xs font-bold text-brand" onClick={() => cart.restore(i.productId)}>Move to cart</button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </Drawer>
  );
}
