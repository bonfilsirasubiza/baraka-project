import { useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { AlertTriangle, ArrowDownToLine, ArrowUpFromLine, ClipboardCheck, Download, Plus, Search, ShoppingCart, X } from "lucide-react";
import { toast } from "sonner";
import { api, download, useApi, useAction } from "../../lib/api";
import { adminApi, deliveryApi } from "../../services";
import { money, when, words } from "../../lib/format";
import { useAuth } from "../../lib/auth";
import { Alert, Badge, ConfirmDialog, Empty, Loading, Modal, PageHeader, Pager, Query, Table } from "../../components/ui";
import { Form } from "../../components/Form";

const METHODS = [["CASH", "Cash"], ["COD", "Cash on delivery"], ["BANK_TRANSFER", "Bank transfer"], ["MTN_MOMO", "MTN Mobile Money"], ["AIRTEL_MONEY", "Airtel Money"]];
const ORDER_STATUSES = ["PENDING", "CONFIRMED", "PROCESSING", "READY_FOR_PICKUP", "DISPATCHED", "OUT_FOR_DELIVERY", "DELIVERED", "CANCELLED", "RETURN_REQUESTED", "RETURNED", "REFUNDED"];

export function Orders() {
  const { can } = useAuth();
  const [params] = useSearchParams();
  const [filter, setFilter] = useState({ q: params.get("q") ?? "", status: "", page: 0 });
  const [modal, setModal] = useState(null);
  const [cancelOrder, setCancelOrder] = useState(null);
  const q = useApi("/admin/orders", filter, { placeholderData: (p) => p });
  const act = useAction(({ url, body }) => api.post(url, body), () => setModal(null));
  const next = (o) => ({ CONFIRMED: "PROCESSING", PROCESSING: o.zoneId ? null : "READY_FOR_PICKUP", READY_FOR_PICKUP: "DELIVERED" })[o.status];
  return (
    <>
      <PageHeader eyebrow="Sales" title="Orders" subtitle="Confirm, fulfil and track every order.">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
          <input className="input w-52 pl-9" aria-label="Search orders" placeholder="Number or customer" value={filter.q} onChange={(e) => setFilter({ ...filter, q: e.target.value, page: 0 })} />
        </div>
        <select className="input w-48" aria-label="Status" value={filter.status} onChange={(e) => setFilter({ ...filter, status: e.target.value, page: 0 })}>
          <option value="">All statuses</option>
          {ORDER_STATUSES.map((s) => <option key={s} value={s}>{words(s)}</option>)}
        </select>
      </PageHeader>
      <Alert action={act} />
      <Query q={q} skeleton={<Loading label="Loading orders" />}>
        {(d) => (
          <>
            <Table rows={d.items} empty="No orders match." columns={[
              { key: "number", label: "Order", render: (o) => <Link className="font-bold text-brand hover:underline" to={`/orders/${o.id}`}>{o.number}</Link> },
              { key: "contactName", label: "Customer" },
              { key: "status", label: "Status", render: (o) => <Badge value={o.status} /> },
              { key: "paymentStatus", label: "Payment", render: (o) => <><Badge value={o.paymentStatus} /><div className="mt-0.5 text-2xs text-ink-muted">{words(o.paymentMethod)}</div></> },
              { key: "total", label: "Total", render: (o) => <strong>{money(o.total)}</strong> },
              { key: "createdAt", label: "Date", render: (o) => <span className="whitespace-nowrap text-xs">{when(o.createdAt)}</span> },
              { key: "actions", label: "Actions", render: (o) => (
                <div className="flex flex-wrap gap-1">
                  {o.status === "PENDING" && (["COD", "CASH"].includes(o.paymentMethod) || o.paymentStatus === "PAID") && <button type="button" className="btn-primary btn-sm" disabled={act.isPending} onClick={() => act.mutate({ url: `/admin/orders/${o.id}/confirm` })}>Confirm</button>}
                  {next(o) && <button type="button" className="btn-primary btn-sm" disabled={act.isPending} onClick={() => act.mutate({ url: `/admin/orders/${o.id}/status`, body: { status: next(o) } })}>Mark {words(next(o)).toLowerCase()}</button>}
                  {can("PAYMENT_RECORD") && ["UNPAID", "PARTIAL"].includes(o.paymentStatus) && o.status !== "CANCELLED" && <button type="button" className="btn-outline btn-sm" onClick={() => setModal({ type: "pay", o })}>Record payment</button>}
                  {["DELIVERED", "RETURN_REQUESTED"].includes(o.status) && <button type="button" className="btn-outline btn-sm" onClick={() => setModal({ type: "return", o })}>Return</button>}
                  {["PENDING", "CONFIRMED", "PROCESSING", "READY_FOR_PICKUP", "DISPATCHED"].includes(o.status) && <button type="button" className="btn-danger btn-sm" onClick={() => setCancelOrder(o)}>Cancel</button>}
                </div>
              ) },
            ]} />
            <Pager data={d} page={filter.page} setPage={(page) => setFilter({ ...filter, page })} />
          </>
        )}
      </Query>
      {modal?.type === "pay" && (
        <Modal title={`Payment for ${modal.o.number}`} onClose={() => setModal(null)}>
          <Form action={act} values={{ amount: modal.o.total, method: modal.o.paymentMethod }} onSubmit={(v) => act.mutate({ url: "/admin/payments", body: { ...v, orderId: modal.o.id } })}
            fields={[{ name: "amount", type: "number", required: true, min: 1, label: "Amount (RWF)" }, { name: "method", type: "select", required: true, label: "Method", options: METHODS.map(([v, l]) => ({ value: v, label: l })) }]} />
        </Modal>
      )}
      {modal?.type === "return" && <ReturnModal order={modal.o} act={act} onClose={() => setModal(null)} />}
      <ConfirmDialog open={!!cancelOrder} title={`Cancel ${cancelOrder?.number ?? "order"}?`} message="Reserved stock is released and the customer is notified. This cannot be undone." confirmLabel="Cancel order" busy={act.isPending}
        onClose={() => setCancelOrder(null)} onConfirm={() => act.mutate({ url: `/orders/${cancelOrder.id}/cancel` }, { onSuccess: () => setCancelOrder(null) })} />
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
      <Query q={q} skeleton={<Loading />}>
        {(o) => o.items.map((i) => (
          <label key={i.id} className="mb-2 flex items-center justify-between gap-2 text-sm">
            <span>{i.name} <span className="text-xs text-ink-muted">({i.quantity - i.returnedQty} returnable)</span></span>
            <input type="number" min="0" max={i.quantity - i.returnedQty} className="input w-20" value={qty[i.id] ?? 0} onChange={(e) => setQty({ ...qty, [i.id]: e.target.value })} />
          </label>
        ))}
      </Query>
      <label className="my-3 flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-brand" checked={restock} onChange={(e) => setRestock(e.target.checked)} />Put goods back into sellable stock</label>
      <Alert action={act} />
      <button type="button" className="btn-primary mt-2" disabled={!items.length || act.isPending} onClick={() => act.mutate({ url: `/admin/orders/${order.id}/return`, body: { items, restock } })}>Record return</button>
    </Modal>
  );
}

export function Pos() {
  const [search, setSearch] = useState("");
  const [lines, setLines] = useState([]);
  const [coupon, setCoupon] = useState("");
  const key = useRef(crypto.randomUUID?.() ?? `${Date.now()}`);
  const products = useApi("/products", { q: search, size: 8 }, { placeholderData: (p) => p });
  const sell = useAction(
    (v) => adminApi.pos({ ...v, items: lines.map(({ id, quantity }) => ({ productId: id, quantity })) }, key.current),
    () => { setLines([]); setCoupon(""); key.current = crypto.randomUUID?.() ?? `${Date.now()}`; toast.success("Sale completed"); },
  );
  const add = (p) => setLines((l) => (l.some((x) => x.id === p.id) ? l.map((x) => (x.id === p.id ? { ...x, quantity: Math.min(x.quantity + 1, Number(p.available) || 99) } : x)) : [...l, { id: p.id, name: p.name, price: Number(p.discountPrice ?? p.price), quantity: 1, available: Number(p.available) }]));
  const total = lines.reduce((n, l) => n + l.price * l.quantity, 0);
  return (
    <>
      <PageHeader eyebrow="Sales" title="Counter sale" subtitle="Sell in the shop with cash, MoMo or Airtel Money." />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <div className="card-flat">
          <div className="relative mb-3">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
            <input className="input pl-9" aria-label="Find product" placeholder="Find product or SKU" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <Query q={products} skeleton={<Loading label="Searching products" />}>
            {(d) => d.items.length === 0 ? <Empty message="No products match." /> : (
              <div className="grid gap-2 sm:grid-cols-2">
                {d.items.map((p) => (
                  <button key={p.id} type="button" disabled={Number(p.available) < 1} onClick={() => add(p)}
                    className="flex items-center gap-2.5 rounded-card border border-line p-2 text-left transition hover:border-brand/50 hover:bg-elevated disabled:opacity-50">
                    <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{p.name}</span><span className="text-xs text-ink-muted">{money(p.discountPrice ?? p.price)} · {p.available} in stock</span></span>
                    <Plus className="h-4 w-4 shrink-0 text-brand" />
                  </button>
                ))}
              </div>
            )}
          </Query>
        </div>
        <div className="card-flat h-fit">
          <h2 className="mb-3 flex items-center gap-2 text-base font-bold"><ShoppingCart className="h-5 w-5 text-brand" />Current sale</h2>
          {lines.length === 0 ? <Empty message="Add products to start a sale." /> : (
            <ul className="mb-3 space-y-2">
              {lines.map((l) => (
                <li key={l.id} className="flex items-center gap-2 rounded-control bg-elevated px-3 py-2 text-sm">
                  <span className="min-w-0 flex-1 truncate font-semibold">{l.quantity} × {l.name}</span>
                  <div className="flex items-center gap-1">
                    <button type="button" className="btn-icon h-7 w-7" aria-label="Decrease" onClick={() => setLines(lines.map((x) => (x.id === l.id ? { ...x, quantity: Math.max(1, x.quantity - 1) } : x)))}>−</button>
                    <button type="button" className="btn-icon h-7 w-7" aria-label="Increase" onClick={() => setLines(lines.map((x) => (x.id === l.id ? { ...x, quantity: Math.min(x.quantity + 1, l.available || 99) } : x)))}>+</button>
                  </div>
                  <strong className="w-24 text-right">{money(l.price * l.quantity)}</strong>
                  <button type="button" className="btn-icon h-7 w-7 text-danger" aria-label={`Remove ${l.name}`} onClick={() => setLines(lines.filter((x) => x.id !== l.id))}><X className="h-3.5 w-3.5" /></button>
                </li>
              ))}
            </ul>
          )}
          <p className="mb-3 flex justify-between border-t border-line pt-3 font-bold"><span>Total before offers</span><span>{money(total)}</span></p>
          <div className="mb-3">
            <label htmlFor="pos-coupon" className="label">Coupon code (optional)</label>
            <input id="pos-coupon" className="input" value={coupon} onChange={(e) => setCoupon(e.target.value)} placeholder="Enter code" />
          </div>
          {lines.length > 0 && (
            <Form action={sell} submitLabel="Payment received — complete sale" onSubmit={(v) => sell.mutate({ ...v, coupon: coupon || null })} values={{ paymentMethod: "CASH" }}
              fields={[
                { name: "paymentMethod", type: "select", required: true, label: "Payment method", options: [["CASH", "Cash"], ["MTN_MOMO", "MTN Mobile Money"], ["AIRTEL_MONEY", "Airtel Money"]].map(([v, l]) => ({ value: v, label: l })) },
                { name: "contactName", label: "Customer name (optional)" }, { name: "contactPhone", type: "tel", label: "Customer phone (optional)" },
              ]} />
          )}
          {sell.data?.data && <p className="mt-3 rounded-control bg-success/10 p-3 text-sm text-success">Sale complete: <Link className="font-bold underline" to={`/orders/${sell.data.data.id}`}>{sell.data.data.number}</Link> · {money(sell.data.data.total)}</p>}
        </div>
      </div>
    </>
  );
}

export function Inventory() {
  const { can } = useAuth();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [productId, setProductId] = useState("");
  const [modal, setModal] = useState(null);
  const [alertFor, setAlertFor] = useState(null);
  const [threshold, setThreshold] = useState("");
  const q = useApi("/admin/inventory", { q: search, page, productId: productId ? Number(productId) : 0 }, { placeholderData: (p) => p });
  const act = useAction(({ url, body }) => api.post(`/admin/inventory/${url}`, body), () => { setModal(null); toast.success("Saved"); });
  const saveAlert = useAction(({ id, minStock }) => api.put(`/admin/resources/products/${id}`, { minStock }), () => { setAlertFor(null); toast.success("Low-stock alert level updated"); });
  const exportCsv = async () => {
    try { await download("/admin/inventory/export.csv", "stock.csv", { q: search }); toast.success("Stock exported to CSV"); }
    catch { toast.error("Could not export stock"); }
  };
  return (
    <Query q={q} skeleton={<Loading label="Loading inventory" />}>
      {(d) => {
        const product = { name: "productId", type: "select", numeric: true, required: true, label: "Product", options: d.products.map((p) => ({ value: String(p.id), label: `${p.name} (${p.sku})` })) };
        const wh = (name, label) => ({ name, type: "select", numeric: true, required: true, label, options: d.warehouses.map((w) => ({ value: String(w.id), label: w.name })) });
        const qty = { name: "quantity", type: "number", required: true, min: 1, label: "Quantity" };
        const reason = { name: "reason", required: true, wide: true, label: "Note / reason" };
        const dateField = { name: "date", type: "date", label: "Date (optional, default today)" };
        const forms = {
          "stock-in": { title: "Stock in", perm: "STOCK_IN", icon: ArrowDownToLine, fields: [product, wh("warehouseId", "Warehouse"), qty,
            { name: "unitCost", type: "number", required: true, min: 1, label: "Unit cost (RWF)" },
            { name: "supplierId", type: "select", numeric: true, required: true, label: "Supplier", options: (d.suppliers ?? []).map((s) => ({ value: String(s.id), label: s.name })) },
            { name: "reference", label: "Supplier invoice reference" }, { name: "serialNumbers", label: "Serial numbers (optional)" }, dateField, reason] },
          "stock-out": { title: "Stock out", perm: "STOCK_OUT", icon: ArrowUpFromLine, fields: [product, wh("warehouseId", "Warehouse"), qty,
            { name: "type", type: "select", required: true, label: "Type", options: [
              { value: "DAMAGE", label: "Damage" }, { value: "INTERNAL_USE", label: "Manual removal / internal use" },
              { value: "RETURN", label: "Return to supplier" }, { value: "ADJUSTMENT", label: "Stock correction" },
            ] }, dateField, reason] },
          transfers: { title: "Request transfer", perm: "STOCK_OUT", icon: ClipboardCheck, fields: [product, wh("fromWarehouse", "From warehouse"), wh("toWarehouse", "To warehouse"), qty] },
          reconcile: { title: "Stock count", perm: "STOCK_TRANSFER_APPROVE", icon: ClipboardCheck, fields: [product, wh("warehouseId", "Warehouse"), { name: "counted", type: "number", required: true, min: 0, label: "Counted quantity" }, reason] },
        };
        const low = d.balances.items.filter((r) => r.low).length;
        const out = d.balances.items.filter((r) => r.outOfStock).length;
        return (
          <>
            <PageHeader eyebrow="Operations" title="Inventory" subtitle="Live stock levels, stock in, stock out, movements and low-stock alerts.">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
                <input className="input w-48 pl-9" aria-label="Search stock" placeholder="Search product or SKU" value={search} onChange={(e) => { setSearch(e.target.value); setPage(0); }} />
              </div>
              <button type="button" className="btn-outline btn-sm" onClick={exportCsv}><Download className="h-4 w-4" />Export CSV</button>
              {Object.entries(forms).map(([k, f]) => can(f.perm) && <button key={k} type="button" className="btn-primary btn-sm" onClick={() => { act.reset(); setModal(k); }}><f.icon className="h-4 w-4" />{f.title}</button>)}
            </PageHeader>
            {(low > 0 || out > 0) && <p className="mb-3 flex flex-wrap items-center gap-2 rounded-control border border-danger/30 bg-danger/10 px-3 py-2 text-sm font-semibold text-danger"><AlertTriangle className="h-4 w-4" />{low} product{low === 1 ? "" : "s"} at or below the low-stock alert level{out > 0 ? `, ${out} out of stock` : ""}.</p>}
            <Alert action={act} />
            <Alert action={saveAlert} />
            <h2 className="h2">Stock on hand</h2>
            <Table rows={d.balances.items} empty="No stock recorded yet. Use Stock in." columns={[
              { key: "sku", label: "SKU", render: (r) => <span className="font-mono text-xs">{r.sku}</span> }, { key: "name", label: "Product", render: (r) => <span className="font-semibold">{r.name}</span> }, { key: "warehouse", label: "Warehouse" },
              { key: "onHand", label: "On hand" }, { key: "reserved", label: "Reserved" }, { key: "minStock", label: "Alert level" },
              { key: "available", label: "Available", render: (r) => r.outOfStock ? <Badge value="OUT OF STOCK" tone="red" /> : r.low ? <Badge value={`${r.available} · low stock`} tone="red" /> : <strong>{r.available}</strong> },
              { key: "actions", label: "", render: (r) => can("PRODUCT_UPDATE") && <button type="button" className="btn-outline btn-sm" onClick={() => { saveAlert.reset(); setThreshold(String(r.minStock ?? 0)); setAlertFor(r); }}>Set alert</button> },
            ]} />
            <Pager data={d.balances} page={page} setPage={setPage} />

            <div className="mt-8 flex flex-wrap items-end justify-between gap-2">
              <div>
                <h2 className="h2 mb-1">Movement history</h2>
                <p className="text-xs text-ink-muted">Date, type, quantity and user for each stock movement.</p>
              </div>
              <label className="text-xs font-semibold text-ink-muted">Filter by product
                <select className="input mt-1 block w-64" aria-label="Filter movements by product" value={productId} onChange={(e) => setProductId(e.target.value)}>
                  <option value="">All products</option>
                  {d.products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </label>
            </div>
            <Table rows={d.movements} empty="No movements for this product." columns={[
              { key: "createdAt", label: "When", render: (m) => <span className="whitespace-nowrap text-xs">{when(m.createdAt)}</span> }, { key: "name", label: "Product" }, { key: "warehouse", label: "Warehouse" },
              { key: "type", label: "Type", render: (m) => <Badge value={m.type} tone={m.quantity < 0 ? "red" : "green"} /> }, { key: "quantity", label: "Qty" }, { key: "reason", label: "Reason" }, { key: "byUser", label: "By" },
            ]} />

            <h2 className="h2 mt-8">Transfers</h2>
            <Table rows={d.transfers} empty="No transfers." columns={[
              { key: "name", label: "Product" }, { key: "source", label: "From" }, { key: "target", label: "To" }, { key: "quantity", label: "Qty" },
              { key: "status", label: "Status", render: (t) => <Badge value={t.status} /> },
              { key: "actions", label: "", render: (t) => t.status === "PENDING" && can("STOCK_TRANSFER_APPROVE") && (
                <div className="flex gap-1">
                  <button type="button" className="btn-primary btn-sm" disabled={act.isPending} onClick={() => act.mutate({ url: `transfers/${t.id}/decision`, body: { approve: true } })}>Approve</button>
                  <button type="button" className="btn-danger btn-sm" disabled={act.isPending} onClick={() => act.mutate({ url: `transfers/${t.id}/decision`, body: { approve: false } })}>Reject</button>
                </div>
              ) },
            ]} />

            {modal && (
              <Modal title={forms[modal].title} onClose={() => setModal(null)}>
                <Form key={modal} fields={forms[modal].fields} action={act} submitLabel={forms[modal].title} onSubmit={(body) => act.mutate({ url: modal, body })} />
              </Modal>
            )}
            {alertFor && (
              <Modal title={`Low-stock alert level: ${alertFor.name}`} onClose={() => setAlertFor(null)} size="sm">
                <p className="mb-3 text-sm text-ink-muted">The product is marked "low stock" when available stock is at or below this number.</p>
                <label className="label" htmlFor="alert-threshold">Alert level (units)</label>
                <input id="alert-threshold" type="number" min="0" className="input" value={threshold} onChange={(e) => setThreshold(e.target.value)} />
                <div className="mt-4 flex justify-end gap-2">
                  <button type="button" className="btn-outline btn-sm" onClick={() => setAlertFor(null)}>Cancel</button>
                  <button type="button" className="btn-primary btn-sm" disabled={saveAlert.isPending || threshold === "" || Number(threshold) < 0} onClick={() => saveAlert.mutate({ id: alertFor.productId, minStock: Number(threshold) })}>Save alert level</button>
                </div>
              </Modal>
            )}
          </>
        );
      }}
    </Query>
  );
}

export function Deliveries() {
  const { can } = useAuth();
  const q = useApi("/admin/deliveries");
  const assign = useAction(({ id, agentId }) => deliveryApi.assign(id, agentId), () => toast.success("Delivery assigned"));
  const cancel = useAction((orderId) => api.post(`/orders/${orderId}/cancel`), () => { setCancelRow(null); toast.success("Delivery cancelled"); });
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [cancelRow, setCancelRow] = useState(null);
  const rows = (q.data?.deliveries ?? []).filter((r) => (!status || r.status === status)
    && (!search.trim() || `${r.number} ${r.contactName} ${r.agent ?? ""}`.toLowerCase().includes(search.trim().toLowerCase())));
  return (
    <>
      <PageHeader eyebrow="Logistics" title="Deliveries" subtitle="Assign riders, follow every delivery and cancel when needed." />
      <div className="mb-3 flex flex-wrap gap-2">
        <div className="relative min-w-52 flex-1 max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
          <input className="input pl-9" aria-label="Search deliveries" placeholder="Search order, recipient or agent" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <select className="input w-44" aria-label="Filter delivery status" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All statuses</option>
          {["PENDING", "ASSIGNED", "ACCEPTED", "COLLECTED", "IN_TRANSIT", "DELIVERED", "FAILED", "CANCELLED"].map((s) => <option key={s} value={s}>{words(s)}</option>)}
        </select>
        <span className="self-center text-xs text-ink-muted">{rows.length} deliver{rows.length === 1 ? "y" : "ies"}</span>
      </div>
      <Alert action={assign} />
      <Alert action={cancel} />
      <Query q={q} skeleton={<Loading label="Loading deliveries" />}>
        {(d) => (
          <Table rows={rows} empty={d.deliveries.length === 0 ? "No deliveries yet." : "No deliveries match this filter."} columns={[
            { key: "number", label: "Order" }, { key: "contactName", label: "Recipient" }, { key: "zone", label: "Zone" }, { key: "address", label: "Address" },
            { key: "status", label: "Status", render: (r) => <Badge value={r.status} /> }, { key: "attempts", label: "Attempts" }, { key: "proofNote", label: "Note", render: (r) => r.proofNote ? <span className="text-xs text-ink-muted">{r.proofNote}</span> : "—" },
            { key: "agent", label: "Agent", render: (r) => (["PENDING", "ASSIGNED", "FAILED"].includes(r.status)
              ? <select className="input min-w-40" aria-label={`Assign agent for ${r.number}`} value="" onChange={(e) => e.target.value && assign.mutate({ id: r.id, agentId: Number(e.target.value) })}>
                <option value="">{r.agent ?? "Assign agent…"}</option>{d.agents.map((a) => <option key={a.id} value={a.id}>{a.fullName}</option>)}
              </select>
              : <span className="font-semibold">{r.agent}</span>) },
            { key: "actions", label: "Actions", render: (r) => can("ORDER_MANAGE") && !["DELIVERED", "CANCELLED", "FAILED"].includes(r.status) && ["PENDING", "CONFIRMED", "PROCESSING", "DISPATCHED"].includes(r.orderStatus)
              ? <button type="button" className="btn-danger btn-sm" onClick={() => setCancelRow(r)}>Cancel delivery</button> : null },
          ]} />
        )}
      </Query>
      <ConfirmDialog open={!!cancelRow} title={`Cancel delivery for ${cancelRow?.number ?? ""}?`} message="The order is cancelled, reserved stock is released and the customer is notified. This cannot be undone." confirmLabel="Cancel delivery" busy={cancel.isPending}
        onClose={() => setCancelRow(null)} onConfirm={() => cancel.mutate(cancelRow.orderId)} />
    </>
  );
}
