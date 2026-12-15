import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { api, useApi, useAction } from "../../lib/api";
import { money, when, words } from "../../lib/format";
import { useAuth } from "../../lib/auth";
import { Alert, Badge, Modal, PageHeader, Pager, Query, Table } from "../../components/ui";
import { Form } from "../../components/Form";

const methods = ["CASH", "COD", "BANK_TRANSFER", "MTN_MOMO", "AIRTEL_MONEY"];

export function Orders() {
  const { can } = useAuth();
  const [filter, setFilter] = useState({ q: "", status: "", page: 0 });
  const [modal, setModal] = useState(null);
  const q = useApi("/admin/orders", filter, { placeholderData: (p) => p });
  const act = useAction(({ url, body }) => api.post(url, body), () => setModal(null));
  const next = (o) => ({ CONFIRMED: "PROCESSING", PROCESSING: o.zoneId ? null : "READY_FOR_PICKUP", READY_FOR_PICKUP: "DELIVERED" })[o.status];
  return (
    <>
      <PageHeader title="Orders">
        <input className="input w-48" aria-label="Search orders" placeholder="Number or name" value={filter.q} onChange={(e) => setFilter({ ...filter, q: e.target.value, page: 0 })} />
        <select className="input w-48" aria-label="Status" value={filter.status} onChange={(e) => setFilter({ ...filter, status: e.target.value, page: 0 })}>
          <option value="">All statuses</option>{["PENDING", "CONFIRMED", "PROCESSING", "READY_FOR_PICKUP", "DISPATCHED", "OUT_FOR_DELIVERY", "DELIVERED", "CANCELLED", "RETURN_REQUESTED", "RETURNED", "REFUNDED"].map((s) => <option key={s} value={s}>{words(s)}</option>)}
        </select>
      </PageHeader>
      <Alert action={act} />
      <Query q={q}>{(d) => (<>
        <Table rows={d.items} empty="No orders." columns={[
          { key: "number", render: (o) => <Link className="font-semibold text-brand" to={`/orders/${o.id}`}>{o.number}</Link> }, { key: "contactName", label: "Customer" },
          { key: "status", render: (o) => <Badge value={o.status} /> }, { key: "paymentStatus", label: "Payment", render: (o) => <><Badge value={o.paymentStatus} /><div className="text-xs text-slate-500">{words(o.paymentMethod)}</div></> },
          { key: "total", render: (o) => money(o.total) }, { key: "createdAt", label: "Date", render: (o) => when(o.createdAt) },
          { key: "actions", render: (o) => (
            <div className="flex flex-wrap gap-1">
              {o.status === "PENDING" && (["COD", "CASH"].includes(o.paymentMethod) || o.paymentStatus === "PAID") && <button className="btn-primary btn-sm" onClick={() => act.mutate({ url: `/admin/orders/${o.id}/confirm` })}>Confirm</button>}
              {next(o) && <button className="btn-primary btn-sm" onClick={() => act.mutate({ url: `/admin/orders/${o.id}/status`, body: { status: next(o) } })}>Mark {words(next(o)).toLowerCase()}</button>}
              {can("PAYMENT_RECORD") && ["UNPAID", "PARTIAL"].includes(o.paymentStatus) && o.status !== "CANCELLED" && <button className="btn-ghost btn-sm" onClick={() => setModal({ type: "pay", o })}>Record payment</button>}
              {["DELIVERED", "RETURN_REQUESTED"].includes(o.status) && <button className="btn-ghost btn-sm" onClick={() => setModal({ type: "return", o })}>Return</button>}
              {["PENDING", "CONFIRMED", "PROCESSING", "READY_FOR_PICKUP", "DISPATCHED"].includes(o.status) && <button className="btn-danger btn-sm" onClick={() => window.confirm(`Cancel ${o.number}?`) && act.mutate({ url: `/orders/${o.id}/cancel` })}>Cancel</button>}
            </div>) },
        ]} />
        <Pager data={d} page={filter.page} setPage={(page) => setFilter({ ...filter, page })} />
      </>)}</Query>
      {modal?.type === "pay" && <Modal title={`Payment for ${modal.o.number}`} onClose={() => setModal(null)}>
        <Form action={act} values={{ amount: modal.o.total, method: modal.o.paymentMethod }} onSubmit={(v) => act.mutate({ url: "/admin/payments", body: { ...v, orderId: modal.o.id } })}
          fields={[{ name: "amount", type: "number", required: true, min: 1 }, { name: "method", type: "select", required: true, options: methods }]} /></Modal>}
      {modal?.type === "return" && <ReturnModal order={modal.o} act={act} onClose={() => setModal(null)} />}
    </>
  );
}

function ReturnModal({ order, act, onClose }) {
  const q = useApi(`/orders/${order.id}`);
  const [qty, setQty] = useState({});
  const [restock, setRestock] = useState(true);
  const items = Object.entries(qty).filter(([, n]) => Number(n) > 0).map(([itemId, n]) => ({ itemId: Number(itemId), quantity: Number(n) }));
  return (
    <Modal title={`Return for ${order.number}`} onClose={onClose}>
      <Query q={q}>{(o) => o.items.map((i) => (
        <label key={i.id} className="mb-2 flex items-center justify-between gap-2 text-sm">{i.name} ({i.quantity - i.returnedQty} returnable)
          <input type="number" min="0" max={i.quantity - i.returnedQty} className="input w-20" value={qty[i.id] ?? 0} onChange={(e) => setQty({ ...qty, [i.id]: e.target.value })} /></label>))}</Query>
      <label className="my-2 flex gap-2 text-sm"><input type="checkbox" checked={restock} onChange={(e) => setRestock(e.target.checked)} /> Put goods back into sellable stock</label>
      <Alert action={act} />
      <button className="btn-primary" disabled={!items.length || act.isPending} onClick={() => act.mutate({ url: `/admin/orders/${order.id}/return`, body: { items, restock } })}>Record return</button>
    </Modal>
  );
}

export function Pos() {
  const [search, setSearch] = useState("");
  const [lines, setLines] = useState([]);
  const key = useRef(crypto.randomUUID?.() ?? `${Date.now()}`);
  const products = useApi("/products", { q: search, size: 8 });
  const sell = useAction(
    (v) => api.post("/admin/pos", { ...v, items: lines.map(({ id, quantity }) => ({ productId: id, quantity })) }, { headers: { "Idempotency-Key": key.current } }),
    () => { setLines([]); key.current = crypto.randomUUID?.() ?? `${Date.now()}`; },
  );
  const add = (p) => setLines((l) => (l.some((x) => x.id === p.id) ? l.map((x) => (x.id === p.id ? { ...x, quantity: x.quantity + 1 } : x)) : [...l, { id: p.id, name: p.name, price: Number(p.discountPrice ?? p.price), quantity: 1 }]));
  return (
    <>
      <PageHeader title="Counter sale" />
      <div className="grid gap-4 lg:grid-cols-2">
        <div><input className="input mb-2" aria-label="Find product" placeholder="Find product or SKU" value={search} onChange={(e) => setSearch(e.target.value)} />
          <Query q={products}>{(d) => <Table rows={d.items} empty="No match." columns={[{ key: "name" }, { key: "available" }, { key: "price", render: (p) => money(p.discountPrice ?? p.price) },
            { key: "add", label: "", render: (p) => <button className="btn-ghost btn-sm" disabled={Number(p.available) < 1} onClick={() => add(p)}>Add</button> }]} />}</Query></div>
        <div className="card">
          <h2 className="h2">Sale</h2>
          {lines.map((l) => <p key={l.id} className="flex items-center justify-between gap-2 text-sm">{l.quantity} x {l.name}<span>{money(l.price * l.quantity)} <button className="ml-2 text-red-700" onClick={() => setLines(lines.filter((x) => x.id !== l.id))}>Remove</button></span></p>)}
          <p className="my-2 border-t pt-2 font-bold">Before offers: {money(lines.reduce((n, l) => n + l.price * l.quantity, 0))}</p>
          {lines.length > 0 && <Form action={sell} submitLabel="Payment received - complete sale" onSubmit={(v) => sell.mutate(v)} values={{ paymentMethod: "CASH" }} fields={[
            { name: "paymentMethod", type: "select", required: true, options: ["CASH", "MTN_MOMO", "AIRTEL_MONEY"] }, { name: "contactName", label: "Customer name" }, { name: "contactPhone", type: "tel" }, { name: "coupon" }]} />}
          {sell.data?.data && <p className="mt-2 rounded-lg bg-emerald-50 p-2 text-sm">Sale complete: <Link className="font-semibold text-brand" to={`/orders/${sell.data.data.id}`}>{sell.data.data.number}</Link>, {money(sell.data.data.total)}</p>}
        </div>
      </div>
    </>
  );
}

export function Inventory() {
  const { can } = useAuth();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [modal, setModal] = useState(null);
  const q = useApi("/admin/inventory", { q: search, page }, { placeholderData: (p) => p });
  const act = useAction(({ url, body }) => api.post(`/admin/inventory/${url}`, body), () => setModal(null));
  return (
    <Query q={q}>{(d) => {
      const product = { name: "productId", type: "select", numeric: true, required: true, options: d.products.map((p) => ({ value: String(p.id), label: `${p.name} (${p.sku})` })) };
      const wh = (name) => ({ name, type: "select", numeric: true, required: true, options: d.warehouses.map((w) => ({ value: String(w.id), label: w.name })) });
      const qty = { name: "quantity", type: "number", required: true, min: 1 };
      const reason = { name: "reason", required: true, wide: true };
      const forms = {
        "stock-in": { title: "Stock in", perm: "STOCK_IN", fields: [product, wh("warehouseId"), qty, { name: "unitCost", type: "number", required: true, min: 1 }, { name: "reference", label: "Supplier invoice" }, { name: "serialNumbers" }, reason] },
        "stock-out": { title: "Stock out", perm: "STOCK_OUT", fields: [product, wh("warehouseId"), qty, { name: "type", type: "select", required: true, options: ["DAMAGE", "INTERNAL_USE", "ADJUSTMENT"] }, reason] },
        transfers: { title: "Request transfer", perm: "STOCK_OUT", fields: [product, wh("fromWarehouse"), wh("toWarehouse"), qty] },
        reconcile: { title: "Stock count", perm: "STOCK_TRANSFER_APPROVE", fields: [product, wh("warehouseId"), { name: "counted", type: "number", required: true }, reason] },
      };
      return (
        <>
          <PageHeader title="Inventory">
            <input className="input w-40" aria-label="Search stock" placeholder="Search" value={search} onChange={(e) => { setSearch(e.target.value); setPage(0); }} />
            {Object.entries(forms).map(([k, f]) => can(f.perm) && <button key={k} className="btn-ghost" onClick={() => { act.reset(); setModal(k); }}>{f.title}</button>)}
          </PageHeader>
          <Alert action={act} />
          <Table rows={d.balances.items} empty="No stock recorded yet. Use Stock in." columns={[{ key: "sku" }, { key: "name" }, { key: "warehouse" }, { key: "onHand" }, { key: "reserved" },
            { key: "available", render: (r) => (r.low ? <Badge value={`${r.available} - low`} tone="red" /> : r.available) }]} />
          <Pager data={d.balances} page={page} setPage={setPage} />
          <h2 className="h2 mt-6">Transfers</h2>
          <Table rows={d.transfers} empty="No transfers." columns={[{ key: "name" }, { key: "source", label: "From" }, { key: "target", label: "To" }, { key: "quantity" }, { key: "status", render: (t) => <Badge value={t.status} /> },
            { key: "actions", render: (t) => t.status === "PENDING" && can("STOCK_TRANSFER_APPROVE") && <div className="flex gap-1">
              <button className="btn-primary btn-sm" onClick={() => act.mutate({ url: `transfers/${t.id}/decision`, body: { approve: true } })}>Approve</button>
              <button className="btn-danger btn-sm" onClick={() => act.mutate({ url: `transfers/${t.id}/decision`, body: { approve: false } })}>Reject</button></div> }]} />
          <h2 className="h2 mt-6">Recent movements</h2>
          <Table rows={d.movements} empty="No movements." columns={[{ key: "createdAt", label: "When", render: (m) => when(m.createdAt) }, { key: "name" }, { key: "warehouse" }, { key: "type", render: (m) => words(m.type) }, { key: "quantity" }, { key: "reason" }, { key: "byUser", label: "By" }]} />
          {modal && <Modal title={forms[modal].title} onClose={() => setModal(null)}><Form fields={forms[modal].fields} action={act} onSubmit={(body) => act.mutate({ url: modal, body })} /></Modal>}
        </>
      );
    }}</Query>
  );
}

export function Deliveries() {
  const q = useApi("/admin/deliveries");
  const assign = useAction(({ id, agentId }) => api.post(`/admin/deliveries/${id}/assign`, { agentId }));
  return (
    <>
      <PageHeader title="Deliveries" />
      <Alert action={assign} />
      <Query q={q}>{(d) => <Table rows={d.deliveries} empty="No deliveries yet." columns={[{ key: "number", label: "Order" }, { key: "contactName", label: "Recipient" }, { key: "zone" }, { key: "address" },
        { key: "status", render: (r) => <Badge value={r.status} /> }, { key: "attempts" }, { key: "proofNote", label: "Note" },
        { key: "agent", render: (r) => (["PENDING", "ASSIGNED", "FAILED"].includes(r.status)
          ? <select className="input" aria-label={`Assign agent for ${r.number}`} value="" onChange={(e) => assign.mutate({ id: r.id, agentId: Number(e.target.value) })}>
            <option value="">{r.agent ?? "Assign agent..."}</option>{d.agents.map((a) => <option key={a.id} value={a.id}>{a.fullName}</option>)}</select>
          : r.agent) }]} />}</Query>
    </>
  );
}
