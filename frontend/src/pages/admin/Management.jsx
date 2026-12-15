import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Activity, Check, Download, FileText, Package, RefreshCw, Search, ShieldCheck, ShoppingBag, TrendingUp, Users as UsersIcon, Warehouse } from "lucide-react";
import { toast } from "sonner";
import { api, errorText, useApi, useAction } from "../../lib/api";
import { adminApi } from "../../services";
import { money, when, words } from "../../lib/format";
import { useAuth } from "../../lib/auth";
import { useCalmMotion, useTheme } from "../../lib/theme";
import { cn } from "../../lib/cn";
import { Alert, Badge, ConfirmDialog, Empty, ErrorState, Loading, Modal, PageHeader, Pager, Query, Skeleton, Table } from "../../components/ui";
import { Form } from "../../components/Form";

function CountUp({ value, duration = 700, format }) {
  const calm = useCalmMotion();
  const [shown, setShown] = useState(value);
  useEffect(() => {
    if (calm || typeof value !== "number") { setShown(value); return; }
    let raf;
    const start = performance.now();
    const from = 0;
    const tick = (now) => {
      const t = Math.min(1, (now - start) / duration);
      setShown(Math.round(from + (value - from) * (1 - Math.pow(1 - t, 3))));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, calm, duration]);
  return <>{format ? format(shown) : shown}</>;
}

const COUNT_ICON = { orders: ShoppingBag, order_count: ShoppingBag, customers: UsersIcon, customer_count: UsersIcon, products: Package, product_count: Package, pending: RefreshCw, pending_orders: RefreshCw, pending_deliveries: TrendingUp, low_stock: Warehouse };
const toneMap = { blue: "bg-brand/10 text-brand", green: "bg-success/10 text-success", amber: "bg-warning/15 text-warning", cyan: "bg-accent/15 text-cyan-700 dark:text-accent", red: "bg-danger/10 text-danger" };

export function Dashboard() {
  const q = useApi("/admin/dashboard");
  const { user, can, canAny, isSuperAdmin } = useAuth();
  const tones = ["blue", "cyan", "green", "amber", "red"];
  const today = new Intl.DateTimeFormat("en-GB", { dateStyle: "full", timeZone: "Africa/Kigali" }).format(new Date());
  return (
    <>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-2xs font-bold uppercase tracking-wider text-brand">{isSuperAdmin ? "Super Admin overview" : "Staff overview"}</p>
          <h1 className="h1">Good day, {user?.fullName?.split(" ")[0]}</h1>
          <p className="mt-1 text-sm text-ink-muted">{today}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {can("ORDER_MANAGE") && <Link to="/admin/orders" className="btn-outline btn-sm">Orders</Link>}
          {canAny(["STOCK_IN", "STOCK_OUT", "PRODUCT_READ"]) && <Link to="/admin/inventory" className="btn-outline btn-sm">Inventory</Link>}
          {canAny(["REPORT_EXPORT", "FINANCE_READ"]) && <Link to="/admin/reports" className="btn-primary btn-sm"><FileText className="h-4 w-4" />Reports</Link>}
          <button type="button" className="btn-outline btn-sm" onClick={() => q.refetch()} disabled={q.isFetching}><RefreshCw className={cn("h-4 w-4", q.isFetching && "animate-spin")} />Refresh</button>
        </div>
      </div>

      <Query q={q} skeleton={<div className="grid grid-cols-2 gap-3 md:grid-cols-4">{Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-24 rounded-card" />)}</div>}>
        {(d) => {
          const counts = Object.entries(d.counts ?? {});
          const numbers = counts.filter(([, v]) => typeof v === "number");
          const other = counts.filter(([, v]) => typeof v !== "number");
          return (
            <>
              <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                {numbers.map(([k, v], i) => {
                  const Icon = COUNT_ICON[k] ?? Activity;
                  return (
                    <div key={k} className="card-flat">
                      <div className="flex items-center justify-between">
                        <span className={cn("grid h-9 w-9 place-items-center rounded-control", toneMap[tones[i % tones.length]])}><Icon className="h-[18px] w-[18px]" /></span>
                        <span className="text-2xs font-semibold text-ink-muted">{words(k)}</span>
                      </div>
                      <p className="mt-3 text-2xl font-extrabold tracking-tight"><CountUp value={v} /></p>
                    </div>
                  );
                })}
                {d.inventoryValue != null && (
                  <div className="card-flat">
                    <div className="flex items-center justify-between"><span className="grid h-9 w-9 place-items-center rounded-control bg-accent/15 text-cyan-700 dark:text-accent"><TrendingUp className="h-[18px] w-[18px]" /></span><span className="text-2xs font-semibold text-ink-muted">Inventory value (cost)</span></div>
                    <p className="mt-3 text-2xl font-extrabold tracking-tight">{money(d.inventoryValue)}</p>
                  </div>
                )}
                {other.map(([k, v]) => <div key={k} className="card-flat"><p className="text-2xs font-semibold text-ink-muted">{words(k)}</p><p className="mt-2 text-xl font-extrabold">{String(v)}</p></div>)}
              </div>

              {d.month && d.month.length > 0 && (
                <section className="mt-6">
                  <h2 className="mb-3 text-base font-bold">This month</h2>
                  <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                    {d.month.map((m) => (
                      <div key={m.metric} className="card-flat">
                        <p className="text-2xs font-semibold uppercase tracking-wide text-ink-muted">{words(m.metric)}</p>
                        <p className="mt-1.5 text-xl font-extrabold">{m.metric === "order_count" ? Number(m.amount) : <CountUp value={Number(m.amount)} format={(n) => money(n)} />}</p>
                        <p className="mt-2 text-2xs text-ink-muted">Current month to date</p>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              <section className="mt-6 grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
                <div className="card-flat">
                  <div className="mb-3 flex items-center justify-between">
                    <div><h2 className="text-base font-bold">Sales, last 30 days</h2><p className="text-xs text-ink-muted">Confirmed sales value per day (RWF)</p></div>
                    <span className="text-2xs font-semibold text-ink-muted">Last 30 days</span>
                  </div>
                  {d.trend?.length === 0 ? <Empty message="No confirmed sales in this period." action={<Link to="/admin/pos" className="btn-primary btn-sm">Record a counter sale</Link>} /> : (
                    <SalesChart trend={d.trend ?? []} />
                  )}
                </div>
                <div className="card-flat">
                  <h2 className="mb-3 text-base font-bold">Quick links</h2>
                  <div className="space-y-1.5">
                    {[
                      ["Orders", "/admin/orders", "ORDER_MANAGE"], ["Counter sale", "/admin/pos", "ORDER_MANAGE"],
                      ["Inventory", "/admin/inventory", "STOCK_IN"], ["Service requests", "/admin/requests", "SERVICE_REQUEST_HANDLE"],
                      ["Support tickets", "/admin/tickets", "SUPPORT_HANDLE"], ["Deliveries", "/admin/deliveries", "DELIVERY_ASSIGN"],
                      ["Products", "/admin/manage/products", "PRODUCT_READ"], ["Users and roles", "/admin/users", "USER_MANAGE"],
                    ].filter(([, , perm]) => can(perm)).map(([label, to]) => (
                      <Link key={to} to={to} className="flex items-center justify-between rounded-control px-3 py-2 text-sm font-semibold text-ink transition hover:bg-elevated hover:text-brand">
                        {label}<span aria-hidden="true">→</span>
                      </Link>
                    ))}
                  </div>
                </div>
              </section>
            </>
          );
        }}
      </Query>
    </>
  );
}

function SalesChart({ trend }) {
  const { preference } = useTheme();
  const data = trend.map((t) => ({ ...t, total: Number(t.total) }));
  const axis = "rgb(var(--c-muted))";
  const grid = "rgb(var(--c-border))";
  return (
    <div className="h-64 w-full" key={preference}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 5, right: 5, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="barBrand" x1="0" y1="0" x2="0" y2="0">
              <stop offset="0%" stopColor="rgb(var(--c-text))" stopOpacity={1} />
              <stop offset="100%" stopColor="rgb(var(--c-muted))" stopOpacity={0.75} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={grid} />
          <XAxis dataKey="day" fontSize={11} tick={{ fill: axis }} tickLine={false} axisLine={false} />
          <YAxis fontSize={11} width={64} tick={{ fill: axis }} tickLine={false} axisLine={false} tickFormatter={(v) => (v >= 1000 ? `${Math.round(v / 1000)}k` : v)} />
          <Tooltip formatter={(v) => money(v)} contentStyle={{ borderRadius: 12, border: `1px solid ${grid}`, background: "rgb(var(--c-card))", color: "rgb(var(--c-text))", fontSize: 12 }} />
          <Bar dataKey="total" name="Sales" fill="url(#barBrand)" radius={[6, 6, 0, 0]} animationDuration={700} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function Reports() {
  const { can } = useAuth();
  const list = useApi("/admin/reports");
  const [name, setName] = useState("");
  const [range, setRange] = useState({});
  const chosen = name || list.data?.[0];
  const rows = useApi(`/admin/reports/${chosen}`, range, { enabled: !!chosen });
  const save = useAction((format) => adminApi.exportReport(chosen, format, range));
  const preset = (days) => {
    const iso = (d) => d.toLocaleDateString("en-CA", { timeZone: "Africa/Kigali" });
    setRange({ from: iso(new Date(Date.now() - (days - 1) * 86400000)), to: iso(new Date()) });
  };
  return (
    <>
      <PageHeader eyebrow="Business intelligence" title="Reports" subtitle="Live figures from your database. Export to PDF, Excel or CSV.">
        {can("REPORT_EXPORT") && ["pdf", "xlsx", "csv"].map((f) => (
          <button key={f} type="button" className={f === "pdf" ? "btn-primary btn-sm" : "btn-outline btn-sm"} disabled={!chosen || save.isPending} onClick={() => save.mutate(f)}><Download className="h-3.5 w-3.5" />Export {f.toUpperCase()}</button>
        ))}
      </PageHeader>
      <div className="card-flat mb-4 flex flex-wrap items-end gap-3">
        <label className="text-xs font-semibold text-ink-muted">Report
          <select className="input mt-1 min-w-52" value={chosen ?? ""} onChange={(e) => setName(e.target.value)}>{(list.data ?? []).map((n) => <option key={n} value={n}>{words(n)}</option>)}</select>
        </label>
        <label className="text-xs font-semibold text-ink-muted">From<input type="date" className="input mt-1" value={range.from ?? ""} onChange={(e) => setRange({ ...range, from: e.target.value || undefined })} /></label>
        <label className="text-xs font-semibold text-ink-muted">To<input type="date" className="input mt-1" value={range.to ?? ""} onChange={(e) => setRange({ ...range, to: e.target.value || undefined })} /></label>
        <div className="flex flex-wrap gap-1.5">
          {[["Today", 1], ["7 days", 7], ["30 days", 30], ["Year", 365]].map(([l, n]) => <button key={l} type="button" className="btn-outline btn-sm" onClick={() => preset(n)}>{l}</button>)}
        </div>
      </div>
      <p className="mb-3 text-xs text-ink-muted">Without dates, date-based reports cover the current month.</p>
      {save.isError && <p role="alert" className="mb-2 text-sm text-danger">{errorText(save.error)}</p>}
      {chosen && <Query q={rows} skeleton={<Loading label="Loading report" />}>{(d) => <Table rows={d} empty="No data for this period." rowKey={(r) => r.id ?? JSON.stringify(r)} columns={Object.keys(d[0] ?? {}).map((key) => ({ key, label: words(key), render: (r) => (typeof r[key] === "number" && /amount|total|revenue|price|cost/i.test(key) ? money(r[key]) : typeof r[key] === "boolean" ? <Badge value={r[key] ? "Yes" : "No"} tone={r[key] ? "green" : "grey"} /> : String(r[key] ?? "")) }))} />}</Query>}
    </>
  );
}

export function Refunds() {
  const { can } = useAuth();
  const q = useApi("/admin/refunds");
  const decide = useAction(({ id, approve }) => adminApi.decideRefund(id, approve));
  const [confirm, setConfirm] = useState(null);
  return (
    <>
      <PageHeader eyebrow="Finance" title="Refunds" subtitle="Approve or reject customer refund requests." />
      <Alert action={decide} />
      <Query q={q}>
        {(rows) => (
          <Table rows={rows} empty="No refunds." columns={[
            { key: "number", label: "Order" }, { key: "amount", label: "Amount", render: (r) => <strong>{money(r.amount)}</strong> }, { key: "reason" },
            { key: "status", label: "Status", render: (r) => <Badge value={r.status} /> }, { key: "createdAt", label: "Date", render: (r) => when(r.createdAt) },
            { key: "actions", label: "Actions", render: (r) => r.status === "PENDING" && can("REFUND_APPROVE") && (
              <div className="flex gap-1">
                <button type="button" className="btn-primary btn-sm" onClick={() => setConfirm({ r, approve: true })}>Approve</button>
                <button type="button" className="btn-danger btn-sm" onClick={() => setConfirm({ r, approve: false })}>Reject</button>
              </div>
            ) },
          ]} />
        )}
      </Query>
      <ConfirmDialog open={!!confirm} title={confirm?.approve ? "Approve refund?" : "Reject refund?"} tone={confirm?.approve ? "primary" : "danger"}
        message={confirm ? `${confirm.approve ? "Approve" : "Reject"} ${money(confirm.r.amount)} for order ${confirm.r.number}?` : ""} confirmLabel={confirm?.approve ? "Approve refund" : "Reject refund"} busy={decide.isPending}
        onClose={() => setConfirm(null)} onConfirm={() => decide.mutate({ id: confirm.r.id, approve: confirm.approve }, { onSuccess: () => setConfirm(null) })} />
    </>
  );
}

function PermissionMatrix({ title, options, start, save, act, onClose }) {
  const [selected, setSelected] = useState(start);
  const [password, setPassword] = useState("");
  const [filter, setFilter] = useState("");
  const groups = useMemo(() => {
    const filtered = options.filter(([, l]) => l.toLowerCase().includes(filter.toLowerCase()));
    const map = new Map();
    filtered.forEach(([v, l]) => { const g = l.split(" ")[0]; if (!map.has(g)) map.set(g, []); map.get(g).push([v, l]); });
    return [...map.entries()];
  }, [options, filter]);
  return (
    <Modal title={title} onClose={onClose} size="lg">
      <label className="label" htmlFor="perm-filter">Filter permissions</label>
      <div className="relative mb-3">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
        <input id="perm-filter" className="input pl-9" placeholder="Search permissions…" value={filter} onChange={(e) => setFilter(e.target.value)} />
      </div>
      <div className="max-h-72 space-y-3 overflow-y-auto rounded-card border border-line p-3">
        {groups.length === 0 && <p className="text-sm text-ink-muted">No permissions match.</p>}
        {groups.map(([g, items]) => (
          <fieldset key={g}>
            <legend className="mb-1 text-2xs font-bold uppercase tracking-wide text-brand">{g}</legend>
            <div className="grid gap-1 sm:grid-cols-2">
              {items.map(([v, l]) => (
                <label key={v} className="flex cursor-pointer items-center gap-2 rounded-control px-1.5 py-1 text-sm hover:bg-elevated">
                  <input type="checkbox" className="h-4 w-4 accent-brand" checked={selected.includes(v)} onChange={(e) => setSelected(e.target.checked ? [...selected, v] : selected.filter((x) => x !== v))} />{l}
                </label>
              ))}
            </div>
          </fieldset>
        ))}
      </div>
      <p className="mt-2 text-xs font-semibold text-ink-muted">{selected.length} permission{selected.length === 1 ? "" : "s"} selected</p>
      <div className="mt-3">
        <label className="label" htmlFor="perm-password">Your password (to confirm)</label>
        <input id="perm-password" type="password" autoComplete="current-password" className="input" value={password} onChange={(e) => setPassword(e.target.value)} />
      </div>
      <Alert action={act} />
      <div className="mt-4 flex justify-end gap-2">
        <button type="button" className="btn-outline btn-sm" onClick={onClose}>Cancel</button>
        <button type="button" className="btn-primary btn-sm" disabled={!password || act.isPending} onClick={() => save(selected, password)}><Check className="h-4 w-4" />Save permissions</button>
      </div>
    </Modal>
  );
}

export function Users() {
  const { can } = useAuth();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [modal, setModal] = useState(null);
  const [confirmStatus, setConfirmStatus] = useState(null);
  const q = useApi("/admin/users", { q: search, page }, { placeholderData: (p) => p });
  const roles = useApi("/admin/roles", null, { retry: false });
  const act = useAction(({ method, url, body }) => api[method](url, body), () => setModal(null));
  const statusAct = useAction(({ id, status }) => adminApi.setUserStatus(id, status), () => setConfirmStatus(null));
  const roleOptions = roles.data?.roles.map((r) => ({ value: r.code, label: r.name })) ?? [];
  const confirmField = { name: "confirmPassword", type: "password", label: "Your password (to confirm)", wide: true };
  const statusVerb = { ACTIVE: "Reactivate", SUSPENDED: "Suspend", DEACTIVATED: "Deactivate" };
  return (
    <>
      <PageHeader eyebrow="Access control" title="Users and roles" subtitle="Create accounts, assign roles and control permissions.">
        <button type="button" className="btn-outline btn-sm" onClick={() => { act.reset(); setModal({ type: "new" }); }}>Add user</button>
        {can("ROLE_MANAGE") && <button type="button" className="btn-primary btn-sm" onClick={() => { act.reset(); setModal({ type: "role" }); }}>New role</button>}
      </PageHeader>
      <div className="mb-3 relative max-w-xs">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
        <input className="input pl-9" aria-label="Search users" placeholder="Search by name, email or phone" value={search} onChange={(e) => { setSearch(e.target.value); setPage(0); }} />
      </div>
      <Alert action={act} />
      <Alert action={statusAct} />
      <Query q={q} skeleton={<Loading />}>
        {(d) => (
          <>
            <Table rows={d.items} empty="No users found." columns={[
              { key: "fullName", label: "Name", render: (u) => <span className="font-semibold">{u.fullName}</span> }, { key: "email", label: "Email" }, { key: "phone", label: "Phone" },
              { key: "roles", label: "Roles", render: (u) => <span className="flex flex-wrap gap-1">{(u.roles ?? "").split(",").filter(Boolean).map((r) => <Badge key={r} value={r} tone={r === "SUPER_ADMIN" ? "cyan" : "grey"} />)}</span> },
              { key: "status", label: "Status", render: (u) => <Badge value={u.status} /> },
              { key: "actions", label: "Actions", render: (u) => (
                <div className="flex flex-wrap gap-1">
                  {["ACTIVE", "SUSPENDED", "DEACTIVATED"].filter((s) => s !== u.status).map((s) => <button key={s} type="button" className="btn-outline btn-sm" onClick={() => setConfirmStatus({ u, status: s })}>{statusVerb[s]}</button>)}
                  {can("ROLE_MANAGE") && <button type="button" className="btn-outline btn-sm" onClick={() => { act.reset(); setModal({ type: "assign", user: u }); }}>Roles</button>}
                </div>
              ) },
            ]} />
            <Pager data={d} page={page} setPage={setPage} />
          </>
        )}
      </Query>

      {roles.data && (
        <section className="mt-8">
          <h2 className="mb-1 text-base font-bold">Roles and permissions</h2>
          <p className="mb-3 text-xs text-ink-muted">{can("ROLE_MANAGE") ? "Select a role to change its permission matrix." : "You can view roles but not change them."}</p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {roles.data.roles.map((r) => (
              <button key={r.id} type="button" disabled={!can("ROLE_MANAGE") || r.code === "SUPER_ADMIN"} onClick={() => { act.reset(); setModal({ type: "perms", role: r }); }}
                className={cn("card-flat text-left transition", can("ROLE_MANAGE") && r.code !== "SUPER_ADMIN" ? "hover:-translate-y-0.5 hover:border-brand/40 hover:shadow-e2" : "cursor-default opacity-90")}>
                <div className="flex items-center justify-between gap-2"><b className="text-sm">{r.name}</b>{r.code === "SUPER_ADMIN" && <span className="rounded-full bg-accent/20 px-2 py-0.5 text-2xs font-bold text-cyan-700 dark:text-accent">Full access</span>}</div>
                <p className="mt-1 text-2xs text-ink-muted">{r.code}</p>
                <p className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-brand"><ShieldCheck className="h-3.5 w-3.5" />{r.permissions ? r.permissions.split(",").filter(Boolean).length : 0} permission{r.permissions?.split(",").filter(Boolean).length === 1 ? "" : "s"}</p>
              </button>
            ))}
          </div>
        </section>
      )}

      {modal?.type === "new" && (
        <Modal title="New user" onClose={() => setModal(null)}>
          <Form action={act} submitLabel="Create user" onSubmit={({ role, ...v }) => act.mutate({ method: "post", url: "/admin/users", body: { ...v, roles: role ? [role] : [] } })} fields={[
            { name: "fullName", required: true, label: "Full name" }, { name: "email", type: "email", required: true, label: "Email" }, { name: "phone", type: "tel", label: "Phone (+2507XXXXXXXX)" },
            { name: "password", type: "password", required: true, minLength: 10, label: "Temporary password", wide: true },
            ...(can("ROLE_MANAGE") ? [{ name: "role", type: "select", options: roleOptions, label: "Role" }, confirmField] : []),
          ]} />
        </Modal>
      )}
      {modal?.type === "role" && (
        <Modal title="New role" onClose={() => setModal(null)}>
          <Form action={act} submitLabel="Create role" onSubmit={(body) => act.mutate({ method: "post", url: "/admin/roles", body })} fields={[{ name: "code", required: true, label: "Code (e.g. CASHIER)" }, { name: "name", required: true, label: "Display name" }]} />
        </Modal>
      )}
      {modal?.type === "assign" && (
        <PermissionMatrix title={`Roles for ${modal.user.email}`} options={roleOptions.map((o) => [o.value, o.label])} start={modal.user.roles?.split(",").filter(Boolean) ?? []} act={act} onClose={() => setModal(null)}
          save={(list, confirmPassword) => act.mutate({ method: "put", url: `/admin/users/${modal.user.id}/roles`, body: { roles: list, confirmPassword } })} />
      )}
      {modal?.type === "perms" && roles.data && (
        <PermissionMatrix title={`Permissions: ${modal.role.name}`} options={roles.data.permissions.map((p) => [p.code, words(p.code)])} start={modal.role.permissions.split(",").filter(Boolean)} act={act} onClose={() => setModal(null)}
          save={(list, confirmPassword) => act.mutate({ method: "put", url: `/admin/roles/${modal.role.id}/permissions`, body: { permissions: list, confirmPassword } })} />
      )}
      <ConfirmDialog open={!!confirmStatus} title={`${confirmStatus ? statusVerb[confirmStatus.status] : ""} user?`} message={confirmStatus ? `Set ${confirmStatus.u.email} to ${confirmStatus.status.toLowerCase()}?` : ""} confirmLabel="Confirm" busy={statusAct.isPending}
        onClose={() => setConfirmStatus(null)} onConfirm={() => statusAct.mutate({ id: confirmStatus.u.id, status: confirmStatus.status })} />
    </>
  );
}

export function Settings() {
  const q = useApi("/admin/settings");
  const save = useAction((v) => api.put("/admin/settings", v));
  return (
    <>
      <PageHeader eyebrow="Configuration" title="System settings" subtitle="Business details shown on the storefront and on documents." />
      <div className="card-flat max-w-2xl">
        <Query q={q} skeleton={<Loading label="Loading settings" />}>
          {(rows) => rows.length === 0 ? <Empty message="No settings available." /> : (
            <Form action={save} values={Object.fromEntries(rows.map((r) => [r.key, r.value]))}
              onSubmit={(v) => save.mutate(Object.fromEntries(Object.entries(v).map(([k, x]) => [k, x ?? ""])))}
              fields={rows.map((r) => ({ name: r.key, label: r.description ?? words(r.key), wide: true }))} />
          )}
        </Query>
      </div>
    </>
  );
}

export function AuditLog() {
  const [page, setPage] = useState(0);
  const [action, setAction] = useState("");
  const [entity, setEntity] = useState("");
  const q = useApi("/admin/audit-logs", { page }, { placeholderData: (p) => p });
  const rows = useMemo(() => (q.data?.items ?? []).filter((r) => (!action || String(r.action).includes(action.toUpperCase())) && (!entity || String(r.entity).includes(entity.toLowerCase()))), [q.data, action, entity]);
  const exportCsv = () => {
    const data = rows;
    const head = ["createdAt", "actor", "action", "entity", "entityId", "beforeValue", "afterValue"];
    const csv = [head.join(","), ...data.map((r) => head.map((h) => `"${String(r[h] ?? "").replace(/"/g, '""')}"`).join(","))].join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const a = document.createElement("a"); a.href = url; a.download = "audit-log.csv"; a.click(); URL.revokeObjectURL(url);
    toast.success("Audit log exported");
  };
  return (
    <>
      <PageHeader eyebrow="Security" title="Audit log" subtitle="Every sensitive staff action is recorded.">
        <button type="button" className="btn-outline btn-sm" onClick={exportCsv} disabled={!rows.length}><Download className="h-3.5 w-3.5" />Export CSV</button>
      </PageHeader>
      <div className="card-flat mb-3 flex flex-wrap gap-2">
        <input className="input w-48" placeholder="Filter action (e.g. ORDER)" aria-label="Filter by action" value={action} onChange={(e) => setAction(e.target.value)} />
        <input className="input w-48" placeholder="Filter entity (e.g. order)" aria-label="Filter by entity" value={entity} onChange={(e) => setEntity(e.target.value)} />
        <span className="self-center text-xs text-ink-muted">{rows.length} entr{rows.length === 1 ? "y" : "ies"} on this page</span>
      </div>
      <Query q={q} skeleton={<Loading />}>
        {(d) => (
          <>
            {rows.length === 0 ? <Empty message="No entries match." /> : (
              <Table rows={rows} empty="No entries." columns={[
                { key: "createdAt", label: "When", render: (r) => <span className="whitespace-nowrap text-xs">{when(r.createdAt)}</span> },
                { key: "actor", label: "Actor" }, { key: "action", label: "Action", render: (r) => <Badge value={r.action} tone="blue" /> }, { key: "entity", label: "Entity" }, { key: "entityId", label: "ID" },
                { key: "beforeValue", label: "Before", render: (r) => <code className="block max-w-48 truncate text-2xs text-ink-muted" title={r.beforeValue}>{r.beforeValue ?? "—"}</code> },
                { key: "afterValue", label: "After", render: (r) => <code className="block max-w-48 truncate text-2xs text-ink-muted" title={r.afterValue}>{r.afterValue ?? "—"}</code> },
              ]} />
            )}
            <Pager data={d} page={page} setPage={setPage} />
          </>
        )}
      </Query>
      <Link to="/admin" className="link mt-4 inline-block text-sm">Back to dashboard</Link>
      {q.isError && <ErrorState message={errorText(q.error)} retry={q.refetch} />}
    </>
  );
}
