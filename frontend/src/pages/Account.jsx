import { Link, useParams } from "react-router-dom";
import { api, download, errorText, useApi, useAction } from "../lib/api";
import { money, when, words } from "../lib/format";
import { useAuth } from "../lib/auth";
import { Alert, Badge, Empty, PageHeader, Query, Table } from "../components/ui";
import { Form } from "../components/Form";

export function Account() {
  const { logout } = useAuth();
  const orders = useApi("/orders");
  const requests = useApi("/service-requests");
  const profile = useApi("/account");
  const notes = useApi("/account/notifications");
  const save = useAction((v) => api.put("/account", v));
  const read = useAction(() => api.post("/account/notifications/read"));
  const remove = useAction((v) => api.post("/account/delete", v), () => logout());
  const exportData = async () => {
    const data = await api.get("/account/export");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
    a.download = "my-baraka-data.json";
    a.click();
  };
  return (
    <div className="space-y-6">
      <section><h1 className="h1 mb-3">My orders</h1>
        <Query q={orders}>{(rows) => <Table rows={rows} empty="You have no orders yet." columns={[
          { key: "number", render: (r) => <Link className="font-semibold text-brand" to={`/orders/${r.id}`}>{r.number}</Link> },
          { key: "status", render: (r) => <Badge value={r.status} /> }, { key: "paymentStatus", render: (r) => <Badge value={r.paymentStatus} /> },
          { key: "total", render: (r) => money(r.total) }, { key: "createdAt", label: "Date", render: (r) => when(r.createdAt) }]} />}</Query></section>
      <section><h2 className="h2">My service requests</h2>
        <Query q={requests}>{(rows) => <Table rows={rows} empty="No service requests." columns={[
          { key: "reference", render: (r) => <Link className="font-semibold text-brand" to={`/requests/${r.id}`}>{r.reference}</Link> },
          { key: "service" }, { key: "status", render: (r) => <Badge value={r.status} /> }, { key: "charge", render: (r) => money(r.charge) }]} />}</Query></section>
      <section><div className="mb-2 flex items-center justify-between"><h2 className="h2 mb-0">Notifications</h2><button className="btn-ghost btn-sm" onClick={() => read.mutate()}>Mark all read</button></div>
        <Query q={notes}>{(rows) => rows.length === 0 ? <Empty message="No notifications." /> : <ul className="space-y-1">{rows.map((n) => <li key={n.id} className={`card py-2 text-sm ${n.read ? "opacity-60" : ""}`}><b>{n.title}</b> - {n.body} <span className="text-xs text-slate-400">{when(n.createdAt)}</span></li>)}</ul>}</Query></section>
      <section className="card"><h2 className="h2">Profile and privacy</h2>
        <Query q={profile}>{(p) => <Form values={p} action={save} onSubmit={(v) => save.mutate(v)} fields={[
          { name: "fullName", required: true }, { name: "phone", type: "tel" }, { name: "district" }, { name: "address" },
          { name: "emailNotifications", type: "checkbox", label: "Email me about my orders" }, { name: "marketingConsent", type: "checkbox", label: "Send me offers" }]} />}</Query>
        <hr className="my-4" />
        <button className="btn-ghost" onClick={exportData}>Download my data</button>
        <details className="mt-3 max-w-sm"><summary className="cursor-pointer text-sm text-red-700">Delete my account</summary>
          <p className="my-2 text-xs text-slate-500">This cannot be undone. Sales records are kept without your login identity.</p>
          <Form action={remove} submitLabel="Delete permanently" onSubmit={(v) => remove.mutate(v)} fields={[{ name: "password", type: "password", required: true, wide: true }]} /></details>
      </section>
    </div>
  );
}

const STEPS = ["PENDING", "CONFIRMED", "PROCESSING", "DISPATCHED", "OUT_FOR_DELIVERY", "DELIVERED"];
const PICKUP = ["PENDING", "CONFIRMED", "PROCESSING", "READY_FOR_PICKUP", "DELIVERED"];

export function OrderDetail() {
  const { id } = useParams();
  const { can } = useAuth();
  const q = useApi(`/orders/${id}`, null, { refetchInterval: 30000 });
  const pay = useAction(() => api.post("/payments", { orderId: Number(id) }));
  const simulate = useAction((success) => api.post(`/payments/${pay.data.data.reference}/sandbox-result`, { success }), () => pay.reset());
  const cancel = useAction(() => api.post(`/orders/${id}/cancel`));
  const back = useAction(() => api.post(`/orders/${id}/return-request`));
  const invoice = useAction((n) => download(`/orders/${id}/invoice.pdf`, `${n}.pdf`));
  return (
    <Query q={q}>{(o) => {
      const steps = o.zoneId ? STEPS : PICKUP;
      const at = steps.indexOf(o.status);
      const reached = Object.fromEntries(o.history.map((h) => [h.toStatus, h.createdAt]));
      return (
        <div className="mx-auto max-w-2xl space-y-4">
          <PageHeader title={o.number}><Badge value={o.status} /><Badge value={o.paymentStatus} /></PageHeader>
          {at >= 0 ? (
            <ol className="card space-y-2" aria-label="Order progress">{steps.map((s, i) => (
              <li key={s} className="flex items-center gap-3 text-sm"><span className={`h-3 w-3 rounded-full ${i <= at ? "bg-brand" : "bg-slate-200"}`} />
                <span className={i <= at ? "font-semibold" : "text-slate-400"}>{words(s)}</span><span className="ml-auto text-xs text-slate-400">{when(reached[s])}</span></li>))}</ol>
          ) : <p className="card text-sm">This order is {words(o.status).toLowerCase()}.</p>}
          {o.deliveryCode && !["DELIVERED", "CANCELLED"].includes(o.status) && <p className="card border-brand text-sm">Delivery code: <b className="text-xl tracking-widest">{o.deliveryCode}</b><br />Give this code to the rider only when you have received your goods.</p>}
          <div className="card text-sm">
            {o.items.map((i) => <p key={i.id} className="flex justify-between gap-2 py-1"><span>{i.quantity} x {i.name}</span><span>{money(i.lineTotal)}</span></p>)}
            <hr className="my-2" />
            {[["Subtotal", o.subtotal], ...(Number(o.discount) > 0 ? [["Discount", -o.discount]] : []), ["Delivery", o.deliveryFee]].map(([l, v]) => <p key={l} className="flex justify-between"><span>{l}</span><span>{money(v)}</span></p>)}
            <p className="flex justify-between text-base font-bold"><span>Total</span><span>{money(o.total)}</span></p>
            <p className="text-xs text-slate-500">VAT included: {money(o.tax)}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {o.status === "PENDING" && o.paymentStatus !== "PAID" && ["MTN_MOMO", "AIRTEL_MONEY", "CARD"].includes(o.paymentMethod) && <button className="btn-primary" disabled={pay.isPending} onClick={() => pay.mutate()}>Pay now</button>}
            {["PENDING", "CONFIRMED"].includes(o.status) && <button className="btn-danger" onClick={() => window.confirm("Cancel this order?") && cancel.mutate()}>Cancel order</button>}
            {o.status === "DELIVERED" && <button className="btn-ghost" onClick={() => back.mutate()}>Request a return</button>}
            {o.invoiceNumber && <button className="btn-ghost" onClick={() => invoice.mutate(o.invoiceNumber)}>Download invoice</button>}
          </div>
          {o.paymentMethod === "BANK_TRANSFER" && o.paymentStatus !== "PAID" && <p className="card text-sm">Contact the store for bank details and quote {o.number}. Staff confirm the order after the money arrives.</p>}
          {pay.data?.data && (
            <div className="card border-amber-300 bg-amber-50 text-sm"><p>{pay.data.data.instructions}</p><p>Reference {pay.data.data.reference}</p>
              {pay.data.data.sandbox && <div className="mt-2 flex gap-2"><button className="btn-primary btn-sm" onClick={() => simulate.mutate(true)}>Simulate success</button><button className="btn-ghost btn-sm" onClick={() => simulate.mutate(false)}>Simulate failure</button></div>}</div>
          )}
          {[pay, simulate, cancel, back].map((a, i) => <Alert key={i} action={a} />)}
          {invoice.isError && <p role="alert" className="text-sm text-red-700">{errorText(invoice.error)}</p>}
          {can("ORDER_MANAGE") && <Link className="text-sm text-brand" to="/admin/orders">Back to order management</Link>}
        </div>
      );
    }}</Query>
  );
}

const NEXT = ["UNDER_REVIEW", "AWAITING_CUSTOMER", "PROCESSING", "COMPLETED", "REJECTED", "CANCELLED"];

export function RequestDetail() {
  const { id } = useParams();
  const { can, user } = useAuth();
  const q = useApi(`/service-requests/${id}`);
  const send = useAction((v) => api.post(`/service-requests/${id}/messages`, v));
  const upload = useAction((file) => { const b = new FormData(); b.append("file", file); return api.post(`/service-requests/${id}/documents`, b); });
  const manage = useAction((v) => api.put(`/service-requests/${id}`, v));
  return (
    <Query q={q}>{(r) => (
      <div className="mx-auto max-w-2xl space-y-4">
        <PageHeader title={`${r.service} - ${r.reference}`}><Badge value={r.status} /><Badge value={r.paid ? "PAID" : "UNPAID"} /></PageHeader>
        <div className="card text-sm"><p className="whitespace-pre-line">{r.details}</p><p className="mt-2 font-bold">Service charge: {money(r.charge)}</p></div>
        <div className="card"><h2 className="h2">Documents</h2>
          {r.documents.map((d) => <button key={d.id} className="btn-ghost btn-sm mb-1 mr-2" onClick={() => download(`/service-requests/${id}/documents/${d.id}`, d.originalName)}>{d.originalName}</button>)}
          <label className="label mt-2">Add a PDF or photo (max 5 MB)<input type="file" accept=".pdf,image/png,image/jpeg,image/webp" className="mt-1 block text-sm" onChange={(e) => e.target.files[0] && upload.mutate(e.target.files[0])} /></label>
          <p className="text-xs text-slate-500">Never send passwords for Irembo, RRA or any other account.</p><Alert action={upload} /></div>
        <div className="card"><h2 className="h2">Messages</h2>
          {r.messages.map((m, i) => <p key={i} className="mb-2 text-sm"><b>{m.author}</b> <span className="text-xs text-slate-400">{when(m.createdAt)}</span><br />{m.body}</p>)}
          <Form key={r.messages.length} action={send} submitLabel="Send" onSubmit={(v) => send.mutate(v)} fields={[{ name: "body", label: "Message", type: "textarea", required: true }]} /></div>
        {can("SERVICE_REQUEST_HANDLE") && (
          <div className="card"><h2 className="h2">Staff actions</h2>
            <button className="btn-ghost btn-sm mb-3" onClick={() => manage.mutate({ assignedTo: user.id })}>Assign to me</button>
            <Form key={r.status + r.charge} action={manage} values={r} onSubmit={(v) => manage.mutate(v)} fields={[{ name: "status", type: "select", options: [r.status, ...NEXT.filter((s) => s !== r.status)] }, { name: "charge", type: "number" }]} />
            {(can("PAYMENT_RECORD") || can("USER_MANAGE")) && <button className="btn-ghost btn-sm mt-2" onClick={() => manage.mutate({ paid: !r.paid })}>Mark as {r.paid ? "unpaid" : "paid"}</button>}
          </div>
        )}
      </div>
    )}</Query>
  );
}
