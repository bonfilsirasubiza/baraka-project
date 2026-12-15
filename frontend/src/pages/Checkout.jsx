import { useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Trash2 } from "lucide-react";
import { api, useApi, useAction } from "../lib/api";
import { money } from "../lib/format";
import { cart, useCart } from "../lib/cart";
import { useAuth } from "../lib/auth";
import { Empty, Query } from "../components/ui";
import { Form } from "../components/Form";

export function Cart() {
  const { items, total } = useCart();
  if (!items.length) return <><Empty message="Your cart is empty." /><p className="text-center"><Link className="btn-primary" to="/shop">Browse products</Link></p></>;
  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="h1 mb-3">Your cart</h1>
      {items.map((i) => (
        <div key={i.productId} className="card mb-2 flex flex-wrap items-center gap-3">
          <Link to={`/product/${i.productId}`} className="min-w-0 flex-1 font-semibold">{i.name}<span className="block text-sm font-normal text-slate-500">{money(i.price)}</span></Link>
          <label className="text-xs">Qty <input type="number" min="1" max={i.max} value={i.quantity} className="input w-20" onChange={(e) => cart.setQuantity(i.productId, Number(e.target.value) || 1)} /></label>
          <b>{money(i.price * i.quantity)}</b>
          <button className="btn-danger btn-sm" aria-label={`Remove ${i.name}`} onClick={() => cart.remove(i.productId)}><Trash2 className="h-4 w-4" /></button>
        </div>
      ))}
      <div className="card flex items-center justify-between"><span>Items subtotal</span><b className="text-lg">{money(total)}</b></div>
      <p className="my-2 text-xs text-slate-500">Final prices, discounts and delivery fees are calculated by the store when you place the order.</p>
      <Link to="/checkout" className="btn-primary w-full">Checkout</Link>
    </div>
  );
}

export function Checkout() {
  const { items, total } = useCart();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [zone, setZone] = useState("");
  // One key per checkout attempt, so a double click cannot create two orders.
  const key = useRef(crypto.randomUUID?.() ?? `${Date.now()}-${Math.random()}`);
  const store = useApi("/public/store");
  const place = useAction(
    (v) => api.post("/orders/checkout", { ...v, zoneId: zone ? Number(zone) : null, items: items.map(({ productId, quantity }) => ({ productId, quantity })) }, { headers: { "Idempotency-Key": key.current } }),
    (r) => { cart.clear(); navigate(`/orders/${r.data.id}`); },
  );
  if (!items.length) return <><Empty message="There is nothing to check out." /><p className="text-center"><Link className="btn-primary" to="/shop">Browse products</Link></p></>;
  return (
    <Query q={store}>{(s) => {
      const z = s.zones.find((x) => String(x.id) === zone);
      const methods = [["MTN_MOMO", "MTN Mobile Money"], ["AIRTEL_MONEY", "Airtel Money"], ["BANK_TRANSFER", "Bank transfer"],
        ...(!z ? [["CASH", "Cash at the store"]] : z.codAllowed ? [["COD", "Cash on delivery"]] : [])];
      return (
        <div className="mx-auto grid max-w-4xl gap-4 md:grid-cols-[1fr_18rem]">
          <div className="card">
            <h1 className="h1 mb-3">Checkout</h1>
            <label className="label" htmlFor="zone">How do you want to receive it?</label>
            <select id="zone" className="input mb-3" value={zone} onChange={(e) => setZone(e.target.value)}>
              <option value="">Pick up at the store (free)</option>
              {s.zones.map((x) => <option key={x.id} value={x.id}>{x.name} - {money(x.fee)}</option>)}
            </select>
            <Form key={zone} action={place} submitLabel="Place order" onSubmit={(v) => place.mutate(v)} values={{ contactName: user.fullName, contactPhone: user.phone }} fields={[
              { name: "contactName", required: true },
              { name: "contactPhone", type: "tel", required: true },
              { name: "paymentMethod", type: "select", required: true, options: methods.map(([value, label]) => ({ value, label })) },
              { name: "coupon", label: "Coupon code" },
              ...(z ? [{ name: "address", label: "Delivery address (sector, cell, landmark)", type: "textarea", required: true }] : []),
            ]} />
          </div>
          <aside className="card h-fit text-sm">
            <h2 className="h2">Summary</h2>
            {items.map((i) => <p key={i.productId} className="flex justify-between gap-2"><span>{i.quantity} x {i.name}</span><span>{money(i.price * i.quantity)}</span></p>)}
            <p className="mt-2 flex justify-between border-t pt-2 font-bold"><span>Estimate</span><span>{money(total + (z && !(z.freeOver != null && total >= z.freeOver) ? Number(z.fee) : 0))}</span></p>
          </aside>
        </div>
      );
    }}</Query>
  );
}
