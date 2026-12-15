import { useEffect, useMemo, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { Bell, CheckCheck, ClipboardList, Download, FileText, Heart, LayoutDashboard, Lock, MessageSquare, Package, ShieldCheck, Sparkles, Trash2, Truck, User } from "lucide-react";
import { api, download, errorText, useApi, useAction } from "../lib/api";
import { orderApi, paymentApi, serviceApi } from "../services";
import { day, money, when, words } from "../lib/format";
import { useAuth } from "../lib/auth";
import { cn } from "../lib/cn";
import { Alert, Avatar, Badge, Breadcrumbs, ConfirmDialog, Empty, ErrorState, Loading, Query, Table } from "../components/ui";
import { Form } from "../components/Form";
import { Tickets } from "./Services";
import { motion, AnimatePresence } from "framer-motion";
import TiltCard from "../components/TiltCard";
import { AnimatedCounter, Stagger, StaggerItem } from "../components/Reveal";

const TABS = [
  ["overview", "Overview", LayoutDashboard], ["orders", "My orders", Package], ["requests", "Service requests", Sparkles],
  ["notifications", "Notifications", Bell], ["support", "Support tickets", MessageSquare], ["profile", "Profile & privacy", User],
];

function useTab() {
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") ?? "overview";
  const setTab = (t) => { const next = new URLSearchParams(params); if (t === "overview") next.delete("tab"); else next.set("tab", t); setParams(next, { replace: true }); };
  return [TABS.some(([k]) => k === tab) ? tab : "overview", setTab];
}

function StatCard({ label, value, icon: Icon, tone = "brand", to, onOpen }) {
  const body = (
    <>
      <span className={cn("grid h-10 w-10 place-items-center rounded-control", tone === "brand" && "bg-brand/10 text-brand", tone === "success" && "bg-success/10 text-success", tone === "warning" && "bg-warning/15 text-warning", tone === "accent" && "bg-accent/15 text-cyan-700 dark:text-accent")}><Icon className="h-5 w-5" /></span>
      <span><span className="block text-xs font-semibold text-ink-muted">{label}</span><span className="block text-xl font-extrabold tracking-tight"><AnimatedCounter value={Number(value) || 0} /></span></span>
    </>
  );
  return to || onOpen ? (
    <TiltCard max={5} className="rounded-card">
      <button type="button" onClick={onOpen} className="card-flat flex h-full w-full items-center gap-3 text-left shadow-depth1 transition hover:shadow-depth2">{body}</button>
    </TiltCard>
  ) : (
    <TiltCard max={5} className="rounded-card">
      <div className="card-flat flex h-full items-center gap-3 shadow-depth1">{body}</div>
    </TiltCard>
  );
}

function OrdersTable({ orders, compact }) {
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const rows = useMemo(() => orders.filter((o) => (!status || o.status === status) && (!search || o.number.toLowerCase().includes(search.toLowerCase()))), [orders, status, search]);
  if (!orders.length) return <Empty icon={Package} message="You have no orders yet." action={<Link to="/shop" className="btn-primary btn-sm">Start shopping</Link>} />;
  return (
    <>
      {!compact && (
        <div className="mb-3 flex flex-wrap gap-2">
          <input className="input w-52" placeholder="Search order number" aria-label="Search orders" value={search} onChange={(e) => setSearch(e.target.value)} />
          <select className="input w-48" aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All statuses</option>
            {[...new Set(orders.map((o) => o.status))].map((s) => <option key={s} value={s}>{words(s)}</option>)}
          </select>
        </div>
      )}
      {rows.length === 0 ? <Empty message="No orders match this filter." /> : (
        <Table rows={compact ? rows.slice(0, 5) : rows} empty="No orders." columns={[
          { key: "number", label: "Order", render: (r) => <Link className="font-bold text-brand hover:underline" to={`/orders/${r.id}`}>{r.number}</Link> },
          { key: "createdAt", label: "Date", render: (r) => day(r.createdAt) },
          { key: "total", label: "Total", render: (r) => <strong>{money(r.total)}</strong> },
          { key: "paymentStatus", label: "Payment", render: (r) => <Badge value={r.paymentStatus} /> },
          { key: "status", label: "Status", render: (r) => <Badge value={r.status} /> },
          { key: "actions", label: "", render: (r) => <Link to={`/orders/${r.id}`} className="btn-outline btn-sm">View</Link> },
        ]} />
      )}
    </>
  );
}

function RequestsTable({ requests, compact }) {
  if (!requests.length) return <Empty icon={Sparkles} message="You have no digital service requests yet." action={<Link to="/services" className="btn-primary btn-sm">Explore services</Link>} />;
  return (
    <Table rows={compact ? requests.slice(0, 5) : requests} empty="No service requests." columns={[
      { key: "reference", label: "Reference", render: (r) => <Link className="font-bold text-brand hover:underline" to={`/requests/${r.id}`}>{r.reference}</Link> },
      { key: "service", label: "Service" },
      { key: "createdAt", label: "Submitted", render: (r) => day(r.createdAt) },
      { key: "charge", label: "Charge", render: (r) => money(r.charge) },
      { key: "status", label: "Status", render: (r) => <Badge value={r.status} /> },
      { key: "actions", label: "", render: (r) => <Link to={`/requests/${r.id}`} className="btn-outline btn-sm">View</Link> },
    ]} />
  );
}

function Overview({ orders, requests, notes, profile, setTab }) {
  const { user } = useAuth();
  const pending = orders.filter((o) => !["DELIVERED", "CANCELLED", "REFUNDED", "RETURNED"].includes(o.status)).length;
  const completed = orders.filter((o) => o.status === "DELIVERED").length;
  const active = requests.filter((r) => !["COMPLETED", "REJECTED", "CANCELLED"].includes(r.status)).length;
  const fields = [profile?.fullName, profile?.phone, profile?.district, profile?.address];
  const completion = Math.round((fields.filter(Boolean).length / fields.length) * 100);
  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden rounded-modal bg-navy p-6 text-white">
        <div aria-hidden="true" className="absolute -right-16 -top-20 h-56 w-56 rounded-full bg-brand/40 blur-3xl" />
        <div className="relative flex flex-wrap items-center gap-4">
          <Avatar name={user?.fullName} size="lg" className="bg-white/15 text-accent" />
          <div className="min-w-0">
            <p className="text-xs font-semibold text-accent">Welcome back</p>
            <h2 className="truncate text-2xl font-extrabold">{user?.fullName} {user?.fullName?.[0] ? "." : ""}</h2>
            <p className="truncate text-sm text-slate-300">{user?.email}</p>
          </div>
        </div>
        <div className="relative mt-5 max-w-sm">
          <div className="mb-1 flex justify-between text-xs"><span className="text-slate-300">Profile completion</span><span className="font-bold text-accent">{completion}%</span></div>
          <div className="h-2 overflow-hidden rounded-full bg-white/15"><div className="h-full rounded-full bg-accent transition-all" style={{ width: `${completion}%` }} /></div>
          {completion < 100 && <button type="button" className="mt-2 text-xs font-bold text-accent hover:underline" onClick={() => setTab("profile")}>Complete your profile →</button>}
        </div>
      </section>

      <Stagger className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StaggerItem><StatCard label="Total orders" value={orders.length} icon={Package} onOpen={() => setTab("orders")} /></StaggerItem>
        <StaggerItem><StatCard label="Pending orders" value={pending} icon={Truck} tone="warning" onOpen={() => setTab("orders")} /></StaggerItem>
        <StaggerItem><StatCard label="Completed orders" value={completed} icon={ShieldCheck} tone="success" onOpen={() => setTab("orders")} /></StaggerItem>
        <StaggerItem><StatCard label="Active service requests" value={active} icon={Sparkles} tone="accent" onOpen={() => setTab("requests")} /></StaggerItem>
      </Stagger>

      <section>
        <div className="mb-3 flex items-center justify-between"><h2 className="text-lg font-bold">Recent orders</h2><button type="button" className="text-sm font-bold text-brand hover:underline" onClick={() => setTab("orders")}>View all</button></div>
        <OrdersTable orders={orders} compact />
      </section>

      <section>
        <div className="mb-3 flex items-center justify-between"><h2 className="text-lg font-bold">Recent notifications</h2><button type="button" className="text-sm font-bold text-brand hover:underline" onClick={() => setTab("notifications")}>View all</button></div>
        {notes.length === 0 ? <Empty icon={Bell} message="No notifications yet." /> : (
          <ul className="space-y-2">
            {notes.slice(0, 4).map((n) => (
              <li key={n.id} className={cn("card-flat text-sm", !n.read && "border-brand/30 bg-brand/5")}>
                <div className="flex items-center justify-between gap-2"><b>{n.title}</b>{!n.read && <span className="h-2 w-2 rounded-full bg-brand" aria-label="Unread" />}</div>
                <p className="text-ink-muted">{n.body}</p><p className="mt-1 text-2xs text-ink-muted">{when(n.createdAt)}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function Notifications({ notes, read }) {
  const [filter, setFilter] = useState("all");
  const unread = notes.filter((n) => !n.read).length;
  const shown = notes.filter((n) => filter === "all" || (filter === "unread" ? !n.read : n.read));
  return (
    <section>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1.5">
          {[["all", "All"], ["unread", `Unread${unread ? ` (${unread})` : ""}`], ["read", "Read"]].map(([v, l]) => (
            <button key={v} type="button" onClick={() => setFilter(v)} className={cn("chip", filter === v && "border-brand bg-brand/10 text-brand")}>{l}</button>
          ))}
        </div>
        <button type="button" className="btn-outline btn-sm" disabled={!unread || read.isPending} onClick={() => read.mutate()}><CheckCheck className="h-4 w-4" />Mark all as read</button>
      </div>
      <Alert action={read} />
      {notes.length === 0 ? <Empty icon={Bell} message="No notifications yet." /> : shown.length === 0 ? <Empty message="Nothing in this filter." /> : (
        <ul className="space-y-2">
          {shown.map((n) => (
            <li key={n.id} className={cn("card-flat text-sm", !n.read && "border-brand/30 bg-brand/5")}>
              <div className="flex items-start justify-between gap-3">
                <div><p className="flex items-center gap-2 font-bold">{n.title}{!n.read && <span className="rounded-full bg-brand px-2 py-0.5 text-2xs text-white">New</span>}</p><p className="mt-0.5 text-ink-muted">{n.body}</p></div>
                <span className="shrink-0 text-2xs text-ink-muted">{when(n.createdAt)}</span>
              </div>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-4 rounded-control bg-elevated px-3 py-2 text-xs text-ink-muted">Email alerts and offer preferences can be changed in the Profile &amp; privacy tab.</p>
    </section>
  );
}

function Profile({ profile, save, logout }) {
  const remove = useAction((v) => api.post("/account/delete", v), () => logout());
  const exportData = async () => {
    try {
      const data = await api.get("/account/export");
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
      a.download = "my-baraka-data.json";
      a.click();
      URL.revokeObjectURL(a.href);
    } catch (e) { toast.error(errorText(e)); }
  };
  return (
    <div className="space-y-6">
      <section className="card-flat">
        <h2 className="mb-1 flex items-center gap-2 text-lg font-bold"><User className="h-5 w-5 text-brand" />Personal information</h2>
        <p className="mb-4 text-xs text-ink-muted">Your email address is <b>{profile?.email}</b> and cannot be changed here. Contact support if it is wrong.</p>
        <Form values={profile} action={save} onSubmit={(v) => save.mutate(v)} fields={[
          { name: "fullName", required: true, label: "Full name" },
          { name: "phone", type: "tel", label: "Phone (+2507XXXXXXXX)" },
          { name: "district", label: "District" },
          { name: "address", label: "Address / sector" },
          { name: "emailNotifications", type: "checkbox", label: "Email me about my orders and requests" },
          { name: "marketingConsent", type: "checkbox", label: "Send me offers and promotions" },
        ]} />
      </section>

      <section className="card-flat">
        <h2 className="mb-1 flex items-center gap-2 text-lg font-bold"><Lock className="h-5 w-5 text-brand" />Password &amp; security</h2>
        <p className="text-xs text-ink-muted">Password changes happen through a secure email link. Your current session stays active until you sign out.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Link to="/forgot" className="btn-outline btn-sm">Change password</Link>
          <button type="button" className="btn-outline btn-sm" onClick={exportData}><Download className="h-3.5 w-3.5" />Download my data</button>
        </div>
      </section>

      <details className="card-flat border-danger/30">
        <summary className="flex cursor-pointer items-center gap-2 text-lg font-bold text-danger"><Trash2 className="h-5 w-5" />Delete account</summary>
        <p className="mb-3 mt-2 text-xs text-ink-muted">This cannot be undone. Sales records are kept without your login identity. Staff accounts must be removed by an administrator. Enter your password to confirm.</p>
        <Form action={remove} submitLabel="Delete permanently" onSubmit={(v) => remove.mutate(v)} fields={[{ name: "password", type: "password", required: true, wide: true, label: "Your password" }]} />
      </details>
    </div>
  );
}

export function Account() {
  const { logout } = useAuth();
  const [tab, setTab] = useTab();
  const orders = useApi("/orders");
  const requests = useApi("/service-requests");
  const profile = useApi("/account");
  const notes = useApi("/account/notifications");
  const save = useAction((v) => api.put("/account", v));
  const read = useAction(() => api.post("/account/notifications/read"));
  const loading = orders.isPending || requests.isPending || profile.isPending || notes.isPending;
  const failed = orders.isError || requests.isError || profile.isError || notes.isError;

  if (failed) return <ErrorState message="We could not load your account data. Please try again." retry={() => { orders.refetch(); requests.refetch(); profile.refetch(); notes.refetch(); }} />;

  return (
    <>
      <Breadcrumbs items={[{ label: "Home", to: "/" }, { label: "My account" }]} />
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="h1">My account</h1><p className="mt-1 text-sm text-ink-muted">Manage your orders, requests, notifications and profile.</p></div>
        <Link to="/wishlist" className="btn-outline btn-sm"><Heart className="h-4 w-4" />My wishlist</Link>
      </div>

      <div className="grid gap-6 lg:grid-cols-[14rem_minmax(0,1fr)]">
        <aside>
          <nav aria-label="Account sections" className="flex gap-1 overflow-x-auto rounded-card border border-line bg-card p-1.5 shadow-e1 lg:sticky lg:top-36 lg:flex-col">
            {TABS.map(([key, label, Icon]) => (
              <button key={key} type="button" aria-current={tab === key ? "page" : undefined} onClick={() => setTab(key)}
                className={cn("flex shrink-0 items-center gap-2.5 rounded-control px-3 py-2.5 text-left text-sm font-semibold transition", tab === key ? "bg-brand text-white shadow-e1" : "text-ink-muted hover:bg-elevated hover:text-ink")}>
                <Icon className="h-4 w-4 shrink-0" />{label}
                {key === "notifications" && (notes.data ?? []).some((n) => !n.read) && <span className={cn("ml-auto rounded-full px-1.5 text-2xs font-bold", tab === key ? "bg-white/20 text-white" : "bg-brand text-white")}>{(notes.data ?? []).filter((n) => !n.read).length}</span>}
              </button>
            ))}
          </nav>
        </aside>

        <div className="min-w-0">
          {loading ? <Loading /> : (
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={tab} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.25, ease: "easeOut" }}>
              {tab === "overview" && <Overview orders={orders.data} requests={requests.data} notes={notes.data} profile={profile.data} setTab={setTab} />}
              {tab === "orders" && <section><h2 className="mb-3 text-lg font-bold">My orders</h2><OrdersTable orders={orders.data} /></section>}
              {tab === "requests" && <section><div className="mb-3 flex items-center justify-between"><h2 className="text-lg font-bold">Digital service requests</h2><Link to="/services" className="btn-primary btn-sm">New request</Link></div><RequestsTable requests={requests.data} /></section>}
              {tab === "notifications" && <Notifications notes={notes.data} read={read} />}
              {tab === "support" && <section><div className="mb-3 flex items-center justify-between"><h2 className="text-lg font-bold">Support tickets</h2><Link to="/support" className="btn-primary btn-sm">Open support page</Link></div><Tickets /></section>}
              {tab === "profile" && <Profile profile={profile.data} save={save} logout={logout} />}
              </motion.div>
            </AnimatePresence>
          )}
        </div>
      </div>
    </>
  );
}

const STEPS = ["PENDING", "CONFIRMED", "PROCESSING", "DISPATCHED", "OUT_FOR_DELIVERY", "DELIVERED"];
const PICKUP = ["PENDING", "CONFIRMED", "PROCESSING", "READY_FOR_PICKUP", "DELIVERED"];

function OrderTimeline({ order }) {
  const steps = order.zoneId ? STEPS : PICKUP;
  const at = steps.indexOf(order.status);
  const reached = Object.fromEntries((order.history ?? []).map((h) => [h.toStatus, h.createdAt]));
  if (at < 0) {
    return <p className="card-flat text-sm">This order is <b>{words(order.status).toLowerCase()}</b>. Contact support if you need help.</p>;
  }
  return (
    <ol className="card-flat space-y-0" aria-label="Order progress">
      {steps.map((s, i) => (
        <li key={s} className="flex gap-3">
          <div className="flex flex-col items-center">
            <span className={cn("mt-1 grid h-6 w-6 shrink-0 place-items-center rounded-full border-2 text-[10px] font-bold", i < at ? "border-success bg-success text-white" : i === at ? "border-brand bg-brand text-white" : "border-line bg-card text-ink-muted")}>
              {i < at ? "✓" : i + 1}
            </span>
            {i < steps.length - 1 && <span className={cn("min-h-6 w-0.5 flex-1", i < at ? "bg-success" : "bg-line")} />}
          </div>
          <div className="flex flex-1 items-start justify-between gap-2 pb-4 text-sm">
            <span className={cn(i <= at ? "font-bold" : "text-ink-muted")}>{words(s)}</span>
            <span className="text-right text-2xs text-ink-muted">{when(reached[s])}</span>
          </div>
        </li>
      ))}
    </ol>
  );
}

export function OrderDetail() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const { can } = useAuth();
  const q = useApi(`/orders/${id}`, null, { refetchInterval: 30000 });
  const pay = useAction(() => paymentApi.start(id));
  const simulate = useAction((success) => paymentApi.sandbox(pay.data.data.reference, success), () => pay.reset());
  const cancel = useAction(() => orderApi.cancel(id));
  const back = useAction(() => orderApi.returnRequest(id));
  const invoice = useAction((n) => orderApi.invoice(id, `${n}.pdf`));
  const [confirmCancel, setConfirmCancel] = useState(false);

  return (
    <Query q={q} skeleton={<div className="mx-auto max-w-3xl space-y-3"><Loading /></div>}>
      {(o) => {
        const canPay = o.status === "PENDING" && o.paymentStatus !== "PAID" && ["MTN_MOMO", "AIRTEL_MONEY", "CARD"].includes(o.paymentMethod);
        return (
          <div className="mx-auto max-w-3xl space-y-4">
            <Breadcrumbs items={[{ label: "Home", to: "/" }, { label: "My account", to: "/account?tab=orders" }, { label: o.number }]} />
            {params.get("new") === "1" && (
              <div role="status" className="flex items-start gap-3 rounded-card border border-success/30 bg-success/10 p-4">
                <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-success" />
                <div><p className="font-bold text-success">Order placed successfully</p><p className="text-sm text-ink-muted">Your order number is <b>{o.number}</b>. {o.paymentMethod === "COD" ? "Pay in cash when your order arrives." : ["CASH"].includes(o.paymentMethod) ? "Pay at the store when you collect." : o.paymentStatus === "PAID" ? "We received your payment." : "Complete payment below to speed up processing."}</p></div>
              </div>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h1 className="h1">Order {o.number}</h1>
              <div className="flex gap-2"><Badge value={o.status} /><Badge value={o.paymentStatus} /></div>
            </div>
            <div className="grid gap-4 md:grid-cols-[1fr_1fr]">
              <div><h2 className="mb-2 text-sm font-bold">Progress</h2><OrderTimeline order={o} /></div>
              <div className="space-y-3">
                {o.deliveryCode && !["DELIVERED", "CANCELLED"].includes(o.status) && (
                  <div className="card-flat border-brand/40 bg-brand/5 text-sm">
                    <p className="font-bold">Delivery code</p>
                    <p className="my-1 text-2xl font-extrabold tracking-[0.3em]">{o.deliveryCode}</p>
                    <p className="text-xs text-ink-muted">Give this code to the rider only when you have received your goods.</p>
                  </div>
                )}
                <div className="card-flat text-sm">
                  <h2 className="mb-2 font-bold">Items</h2>
                  {o.items.map((i) => (
                    <p key={i.id} className="flex justify-between gap-2 py-1"><span><b>{i.quantity}×</b> {i.name}{i.returnedQty > 0 && <span className="text-xs text-ink-muted"> ({i.returnedQty} returned)</span>}</span><span>{money(i.lineTotal ?? i.unitPrice * i.quantity)}</span></p>
                  ))}
                  <hr className="my-2 border-line" />
                  <dl className="space-y-1">
                    {[["Subtotal", o.subtotal], ...(Number(o.discount) > 0 ? [["Discount", -o.discount]] : []), ["Delivery", o.deliveryFee]].map(([l, v]) => <div key={l} className="flex justify-between"><dt className="text-ink-muted">{l}</dt><dd>{money(v)}</dd></div>)}
                    <div className="flex justify-between text-base font-extrabold"><dt>Total</dt><dd>{money(o.total)}</dd></div>
                  </dl>
                  <p className="mt-1 text-2xs text-ink-muted">VAT included: {money(o.tax)}</p>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {canPay && <button type="button" className="btn-primary" disabled={pay.isPending} onClick={() => pay.mutate()}>Pay now</button>}
              {["PENDING", "CONFIRMED"].includes(o.status) && <button type="button" className="btn-danger" onClick={() => setConfirmCancel(true)}>Cancel order</button>}
              {o.status === "DELIVERED" && <button type="button" className="btn-outline" disabled={back.isPending} onClick={() => back.mutate()}>Request a return</button>}
              {o.invoiceNumber && <button type="button" className="btn-outline" disabled={invoice.isPending} onClick={() => invoice.mutate(o.invoiceNumber)}><Download className="h-4 w-4" />Download invoice</button>}
            </div>
            {o.paymentMethod === "BANK_TRANSFER" && o.paymentStatus !== "PAID" && <p className="card-flat text-sm">Contact the store for bank details and quote <b>{o.number}</b>. Staff confirm the order after the money arrives.</p>}
            {pay.data?.data && (
              <div className="card-flat border-warning/40 bg-warning/10 text-sm">
                <p>{pay.data.data.instructions}</p>
                <p className="mt-1 font-semibold">Reference: {pay.data.data.reference}</p>
                {pay.data.data.sandbox && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button type="button" className="btn-primary btn-sm" disabled={simulate.isPending} onClick={() => simulate.mutate(true)}>Simulate success</button>
                    <button type="button" className="btn-outline btn-sm" disabled={simulate.isPending} onClick={() => simulate.mutate(false)}>Simulate failure</button>
                  </div>
                )}
              </div>
            )}
            {pay.isError && <p role="alert" className="rounded-control bg-danger/10 px-3 py-2 text-sm text-danger">{errorText(pay.error)}</p>}
            {[simulate, cancel, back].map((a, i) => <Alert key={i} action={a} />)}
            {invoice.isError && <p role="alert" className="text-sm text-danger">{errorText(invoice.error)}</p>}
            <div className="flex flex-wrap gap-3 text-sm">
              <Link className="link" to="/account?tab=orders">Back to my orders</Link>
              {can("ORDER_MANAGE") && <Link className="link" to="/admin/orders">Open order management</Link>}
            </div>
            <ConfirmDialog open={confirmCancel} title="Cancel this order?" message={`Order ${o.number} will be cancelled and reserved stock released. This cannot be undone.`} confirmLabel="Cancel order" busy={cancel.isPending} onClose={() => setConfirmCancel(false)} onConfirm={() => cancel.mutate(undefined, { onSuccess: () => setConfirmCancel(false) })} />
          </div>
        );
      }}
    </Query>
  );
}

const REQ_FLOW = ["SUBMITTED", "UNDER_REVIEW", "PROCESSING", "COMPLETED"];
const NEXT = ["UNDER_REVIEW", "AWAITING_CUSTOMER", "PROCESSING", "COMPLETED", "REJECTED", "CANCELLED"];

export function RequestDetail() {
  const { id } = useParams();
  const { can, user } = useAuth();
  const q = useApi(`/service-requests/${id}`);
  const send = useAction((v) => serviceApi.message(id, v));
  const upload = useAction((file) => serviceApi.upload(id, file));
  const manage = useAction((v) => serviceApi.manage(id, v));
  const [preview, setPreview] = useState(null);
  const [fileError, setFileError] = useState("");

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview.url); }, [preview]);
  const pickFile = (file) => {
    setFileError("");
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) { setFileError("The file must be 5 MB or smaller."); return; }
    if (!/^(application\/pdf|image\/(png|jpeg|webp))$/.test(file.type)) { setFileError("Use a PDF, PNG, JPEG or WebP file."); return; }
    setPreview({ file, url: URL.createObjectURL(file), image: file.type.startsWith("image/") });
  };

  return (
    <Query q={q}>
      {(r) => {
        const rejected = ["REJECTED", "CANCELLED"].includes(r.status);
        const at = rejected ? -1 : REQ_FLOW.indexOf(r.status);
        const shownStep = r.status === "AWAITING_CUSTOMER" ? 1 : at;
        return (
          <div className="mx-auto max-w-3xl space-y-4">
            <Breadcrumbs items={[{ label: "Home", to: "/" }, { label: "My account", to: "/account?tab=requests" }, { label: r.reference }]} />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div><p className="text-2xs font-bold uppercase tracking-wide text-brand">Service request</p><h1 className="h1">{r.service}</h1><p className="text-sm text-ink-muted">Reference {r.reference}</p></div>
              <div className="flex gap-2"><Badge value={r.status} /><Badge value={r.paid ? "PAID" : "UNPAID"} /></div>
            </div>

            {rejected ? <p className="card-flat text-sm">This request is <b>{words(r.status).toLowerCase()}</b>. See messages below or contact support.</p> : (
              <ol className="card-flat grid gap-2 sm:grid-cols-4" aria-label="Request progress">
                {REQ_FLOW.map((s, i) => (
                  <li key={s} className="flex items-center gap-2 text-sm">
                    <span className={cn("grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-bold", i < shownStep ? "bg-success text-white" : i === shownStep ? "bg-brand text-white" : "bg-elevated text-ink-muted")}>{i < shownStep ? "✓" : i + 1}</span>
                    <span className={cn(i <= shownStep ? "font-bold" : "text-ink-muted")}>{words(s)}</span>
                  </li>
                ))}
              </ol>
            )}
            {r.status === "AWAITING_CUSTOMER" && <p className="rounded-control border border-warning/40 bg-warning/10 px-3 py-2 text-sm"><b>Action needed:</b> our team is waiting for more information or documents from you. Reply below or upload the requested file.</p>}
            {r.status === "COMPLETED" && <p className="rounded-control border border-success/30 bg-success/10 px-3 py-2 text-sm text-success">Your request is completed. Download your documents below or ask us for the result.</p>}

            <div className="card-flat text-sm"><h2 className="mb-2 font-bold">Your request</h2><p className="whitespace-pre-line text-ink-muted">{r.details}</p><p className="mt-3 font-extrabold">Service charge: {money(r.charge)}</p><p className="mt-1 text-2xs text-ink-muted">BARAKA is a private assistance service, not an official government platform. Official fees paid to institutions are separate.</p></div>

            <div className="card-flat">
              <h2 className="mb-2 text-base font-bold">Documents</h2>
              {r.documents.length === 0 ? <p className="text-sm text-ink-muted">No documents uploaded yet.</p> : (
                <ul className="mb-3 space-y-1.5">
                  {r.documents.map((d) => (
                    <li key={d.id} className="flex items-center justify-between gap-2 rounded-control bg-elevated px-3 py-2 text-sm">
                      <span className="flex min-w-0 items-center gap-2"><FileText className="h-4 w-4 shrink-0 text-brand" /><span className="truncate">{d.originalName}</span></span>
                      <button type="button" className="btn-outline btn-sm shrink-0" onClick={() => download(`/service-requests/${id}/documents/${d.id}`, d.originalName)}>Download</button>
                    </li>
                  ))}
                </ul>
              )}
              <label className="label" htmlFor="req-upload">Add a PDF or photo (max 5 MB)</label>
              <input id="req-upload" type="file" accept=".pdf,image/png,image/jpeg,image/webp" className="block w-full text-sm text-ink-muted file:mr-3 file:rounded-control file:border-0 file:bg-brand/10 file:px-3 file:py-2 file:text-sm file:font-semibold file:text-brand" onChange={(e) => pickFile(e.target.files[0])} />
              {fileError && <p role="alert" className="mt-1 text-xs text-danger">{fileError}</p>}
              {preview && (
                <div className="mt-3 rounded-control border border-line p-3">
                  <p className="mb-2 flex items-center justify-between gap-2 text-xs font-semibold"><span className="truncate">{preview.file.name}</span><button type="button" className="text-danger" onClick={() => { URL.revokeObjectURL(preview.url); setPreview(null); }}>Remove</button></p>
                  {preview.image && <img src={preview.url} alt="Document preview" className="max-h-48 rounded-control object-contain" />}
                  <button type="button" className="btn-primary btn-sm mt-2" disabled={upload.isPending} onClick={() => upload.mutate(preview.file, { onSuccess: () => { URL.revokeObjectURL(preview.url); setPreview(null); } })}>{upload.isPending ? "Uploading…" : "Upload document"}</button>
                </div>
              )}
              <p className="mt-2 text-2xs text-ink-muted">Never send passwords for Irembo, RRA or any other account.</p>
              <Alert action={upload} />
            </div>

            <div className="card-flat">
              <h2 className="mb-3 text-base font-bold">Messages with support</h2>
              {r.messages.length === 0 ? <p className="mb-3 text-sm text-ink-muted">No messages yet. Ask us anything about this request.</p> : (
                <ul className="mb-3 space-y-2">
                  {r.messages.map((m, i) => (
                    <li key={i} className={cn("max-w-[85%] rounded-card px-3 py-2 text-sm", m.author === user?.fullName || m.author === "You" ? "ml-auto bg-brand/10" : "bg-elevated")}>
                      <p className="mb-0.5 flex items-center justify-between gap-3 text-2xs font-bold text-ink-muted"><span>{m.author}</span><span>{when(m.createdAt)}</span></p>
                      <p className="whitespace-pre-line">{m.body}</p>
                    </li>
                  ))}
                </ul>
              )}
              <Form key={r.messages.length} action={send} submitLabel="Send message" onSubmit={(v) => send.mutate(v)} fields={[{ name: "body", label: "Message", type: "textarea", required: true, wide: true }]} />
            </div>

            {can("SERVICE_REQUEST_HANDLE") && (
              <div className="card-flat border-brand/30">
                <h2 className="mb-3 flex items-center gap-2 text-base font-bold"><ClipboardList className="h-5 w-5 text-brand" />Staff actions</h2>
                <div className="mb-3 flex flex-wrap gap-2">
                  <button type="button" className="btn-outline btn-sm" disabled={manage.isPending} onClick={() => manage.mutate({ assignedTo: user.id })}>Assign to me</button>
                  {(can("PAYMENT_RECORD") || can("USER_MANAGE")) && <button type="button" className="btn-outline btn-sm" disabled={manage.isPending} onClick={() => manage.mutate({ paid: !r.paid })}>Mark as {r.paid ? "unpaid" : "paid"}</button>}
                </div>
                <Form key={r.status + r.charge} action={manage} values={r} onSubmit={(v) => manage.mutate(v)} fields={[
                  { name: "status", type: "select", label: "Status", options: [r.status, ...NEXT.filter((s) => s !== r.status)].map((s) => ({ value: s, label: words(s) })) },
                  { name: "charge", type: "number", label: "Charge (RWF)" },
                ]} />
                <Alert action={manage} />
              </div>
            )}
          </div>
        );
      }}
    </Query>
  );
}

