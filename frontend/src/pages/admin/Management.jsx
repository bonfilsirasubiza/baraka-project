import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Activity, ArrowDownRight, ArrowUpRight, Check, ClipboardList, Download, FileText, KeyRound, Package, Pencil, Plus, Printer, RefreshCw, Search, ShieldCheck, ShoppingBag, Ticket, Trash2, TrendingUp, Users as UsersIcon, Warehouse } from "lucide-react";
import { toast } from "sonner";
import { api, useApi, useAction } from "../../lib/api";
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
    const tick = (now) => {
      const t = Math.min(1, (now - start) / duration);
      setShown(Math.round(value * (1 - Math.pow(1 - t, 3))));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, calm, duration]);
  return <>{format ? format(shown) : shown}</>;
}

const COUNT_ICON = { orders: ShoppingBag, order_count: ShoppingBag, customers: UsersIcon, customer_count: UsersIcon, products: Package, product_count: Package, pending: RefreshCw, pending_orders: RefreshCw, pending_deliveries: TrendingUp, low_stock: Warehouse };
const toneMap = { blue: "bg-brand/10 text-brand", green: "bg-success/10 text-success", amber: "bg-warning/15 text-warning", cyan: "bg-accent/15 text-cyan-700 dark:text-accent", red: "bg-danger/10 text-danger" };

const SUPER_CARDS = [
  ["todaySales", "Today's sales", ShoppingBag, true],
  ["todayOrders", "Today's orders", Package, false],
  ["serviceRequests", "Service requests", ClipboardList, false],
  ["lowStock", "Low-stock items", Warehouse, false],
  ["newCustomers", "New customers today", UsersIcon, false],
  ["openTickets", "Open support tickets", Ticket, false],
];

function SuperDashboard({ q, user, can, today }) {
  return (
    <>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-2xs font-bold uppercase tracking-wider text-ink-muted">Super Admin overview</p>
          <h1 className="h1">Good day, {user?.fullName?.split(" ")[0]}</h1>
          <p className="mt-1 text-sm text-ink-muted">{today}</p>
        </div>
        <div className="flex flex-wrap gap-2 no-print">
          {can("PRODUCT_CREATE") && <Link to="/admin/manage/products?new=1" className="btn-outline btn-sm"><Plus className="h-4 w-4" />Add product</Link>}
          {can("ORDER_MANAGE") && can("PAYMENT_RECORD") && <Link to="/admin/pos" className="btn-outline btn-sm"><ShoppingBag className="h-4 w-4" />Counter sale</Link>}
          {can("REPORT_EXPORT") && <Link to="/admin/reports" className="btn-primary btn-sm"><FileText className="h-4 w-4" />Reports</Link>}
          <button type="button" className="btn-outline btn-sm" onClick={() => q.refetch()} disabled={q.isFetching}><RefreshCw className={cn("h-4 w-4", q.isFetching && "animate-spin")} />Refresh</button>
        </div>
      </div>
      <Query q={q} skeleton={<><div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-28 rounded-card" />)}</div><div className="mt-4 grid gap-4 lg:grid-cols-3"><Skeleton className="h-72 rounded-card lg:col-span-2" /><Skeleton className="h-72 rounded-card" /></div></>}>
        {(d) => {
          const cards = d.cards ?? {};
          const trend = (d.trend ?? []).map((t) => ({ ...t, total: Number(t.total) }));
          const quick = [
            ["Add product", "/admin/manage/products?new=1", () => can("PRODUCT_CREATE")],
            ["Counter sale", "/admin/pos", () => can("ORDER_MANAGE") && can("PAYMENT_RECORD")],
            ["Orders", "/admin/orders", () => can("ORDER_MANAGE")],
            ["Receive stock", "/admin/inventory", () => can("STOCK_IN")],
            ["Service requests", "/admin/requests", () => can("SERVICE_REQUEST_HANDLE")],
            ["Support tickets", "/admin/tickets", () => can("SUPPORT_HANDLE")],
            ["Users and roles", "/admin/users", () => can("USER_MANAGE")],
            ["Reports", "/admin/reports", () => can("REPORT_EXPORT")],
            ["Platform health", "/admin/health", () => can("ROLE_MANAGE")],
            ["Settings", "/admin/settings", () => can("SYSTEM_SETTINGS_MANAGE")],
          ].filter(([, , ok]) => ok());
          const maxStatus = Math.max(1, ...(d.ordersByStatus ?? []).map((s) => Number(s.count)));
          return (
            <>
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
                {SUPER_CARDS.map(([key, label, Icon, isMoney]) => (
                  <div key={key} className="card-flat" data-card={key}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="grid h-9 w-9 place-items-center rounded-control bg-elevated text-ink"><Icon className="h-[18px] w-[18px]" /></span>
                      <span className="text-right text-2xs font-semibold text-ink-muted">{label}</span>
                    </div>
                    <p className="mt-3 text-2xl font-extrabold tracking-tight">
                      {isMoney ? <CountUp value={Number(cards[key] ?? 0)} format={(n) => money(n)} /> : <CountUp value={Number(cards[key] ?? 0)} />}
                    </p>
                  </div>
                ))}
              </div>

              <section className="mt-5 grid gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
                <div className="card-flat">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div><h2 className="text-base font-bold">Sales trend</h2><p className="text-xs text-ink-muted">Confirmed sales value per day, last 30 days (RWF)</p></div>
                    <span className="text-2xs font-semibold text-ink-muted">Last 30 days</span>
                  </div>
                  {trend.length === 0 ? <Empty message="No confirmed sales in this period." action={<Link to="/admin/pos" className="btn-primary btn-sm">Record a counter sale</Link>} /> : <SalesChart trend={trend} />}
                </div>
                <div className="card-flat">
                  <h2 className="mb-3 text-base font-bold">Quick actions</h2>
                  <div className="grid grid-cols-2 gap-2">
                    {quick.map(([label, to]) => (
                      <Link key={to} to={to} className="flex items-center justify-between gap-2 rounded-control border border-line bg-card px-3 py-2 text-xs font-semibold text-ink transition hover:bg-elevated">
                        <span className="truncate">{label}</span><span aria-hidden="true">→</span>
                      </Link>
                    ))}
                  </div>
                </div>
              </section>

              <section className="mt-4 grid gap-4 lg:grid-cols-2">
                <div className="card-flat">
                  <h2 className="mb-3 text-base font-bold">Orders by status</h2>
                  {(d.ordersByStatus ?? []).length === 0 ? <Empty message="No orders yet." /> : (
                    <ul className="space-y-2.5">
                      {d.ordersByStatus.map((s) => (
                        <li key={s.status}>
                          <div className="mb-1 flex items-center justify-between gap-2 text-xs"><Badge value={s.status} /><span className="font-bold">{s.count}</span></div>
                          <div className="h-2 overflow-hidden rounded-full bg-elevated"><div className="h-full rounded-full bg-ink/80" style={{ width: `${Math.max(4, (Number(s.count) / maxStatus) * 100)}%` }} /></div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <div className="card-flat">
                  <h2 className="mb-3 text-base font-bold">Top products</h2>
                  {(d.topProducts ?? []).length === 0 ? <Empty message="No product sales in the last 30 days." /> : (
                    <Table rows={d.topProducts} empty="No product sales." rowKey={(r) => r.name} dense columns={[
                      { key: "name", label: "Product", render: (r) => <span className="font-semibold">{r.name}</span> },
                      { key: "units", label: "Units sold" },
                      { key: "revenue", label: "Revenue", render: (r) => <strong>{money(r.revenue)}</strong> },
                    ]} />
                  )}
                </div>
              </section>

              <section className="mt-4 grid gap-4 lg:grid-cols-2">
                <div className="card-flat">
                  <h2 className="mb-3 text-base font-bold">Top services</h2>
                  {(d.topServices ?? []).length === 0 ? <Empty message="No service requests yet." /> : (
                    <Table rows={d.topServices} empty="No service requests." rowKey={(r) => r.name} dense columns={[
                      { key: "name", label: "Service", render: (r) => <span className="font-semibold">{r.name}</span> },
                      { key: "requests", label: "Requests" },
                      { key: "charges", label: "Charges", render: (r) => money(r.charges) },
                    ]} />
                  )}
                </div>
                <div className="card-flat">
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <h2 className="text-base font-bold">Recent activity</h2>
                    {can("AUDIT_LOG_READ") && <Link to="/admin/audit" className="text-xs font-bold text-ink hover:underline">View audit log →</Link>}
                  </div>
                  {(d.recentActivity ?? []).length === 0 ? <Empty message="No activity recorded yet." /> : (
                    <ul className="divide-y divide-line/70 text-sm">
                      {d.recentActivity.map((a, i) => (
                        <li key={`${a.createdAt}-${i}`} className="flex items-start justify-between gap-3 py-2">
                          <div className="min-w-0">
                            <p className="truncate font-semibold">{words(a.action)} <span className="font-normal text-ink-muted">· {words(a.entity)}{a.entityId ? ` #${a.entityId}` : ""}</span></p>
                            <p className="truncate text-2xs text-ink-muted">{a.actor ?? "System"}</p>
                          </div>
                          <span className="shrink-0 whitespace-nowrap text-2xs text-ink-muted">{when(a.createdAt)}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </section>
            </>
          );
        }}
      </Query>
    </>
  );
}

export function Dashboard() {
  const q = useApi("/admin/dashboard");
  const { user, can, canAny, isSuperAdmin } = useAuth();
  const tones = ["blue", "cyan", "green", "amber", "red"];
  const today = new Intl.DateTimeFormat("en-GB", { dateStyle: "full", timeZone: "Africa/Kigali" }).format(new Date());
  if (isSuperAdmin) return <SuperDashboard q={q} user={user} can={can} today={today} />;
  return (
    <>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-2xs font-bold uppercase tracking-wider text-brand">Staff overview</p>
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
          const quick = [
            ["Orders", "/admin/orders", "ORDER_MANAGE"], ["Counter sale", "/admin/pos", "ORDER_MANAGE"],
            ["Inventory", "/admin/inventory", "STOCK_IN"], ["Service requests", "/admin/requests", "SERVICE_REQUEST_HANDLE"],
            ["Support tickets", "/admin/tickets", "SUPPORT_HANDLE"], ["Deliveries", "/admin/deliveries", "DELIVERY_ASSIGN"],
            ["Products", "/admin/manage/products", "PRODUCT_READ"], ["Users and roles", "/admin/users", "USER_MANAGE"],
          ].filter(([, , perm]) => can(perm));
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
                  {d.trend?.length === 0 ? <Empty message="No confirmed sales in this period." action={can("ORDER_MANAGE") ? <Link to="/admin/pos" className="btn-primary btn-sm">Record a counter sale</Link> : undefined} /> : <SalesChart trend={d.trend ?? []} />}
                </div>
                <div className="card-flat">
                  <h2 className="mb-3 text-base font-bold">Quick links</h2>
                  {quick.length === 0 ? <Empty message="No actions for your role." /> : (
                    <div className="space-y-1.5">
                      {quick.map(([label, to]) => (
                        <Link key={to} to={to} className="flex items-center justify-between rounded-control px-3 py-2 text-sm font-semibold text-ink transition hover:bg-elevated hover:text-brand">
                          {label}<span aria-hidden="true">→</span>
                        </Link>
                      ))}
                    </div>
                  )}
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

/* ---------- Reports ---------- */
const RANGE_REPORTS = new Set(["finance", "sales", "orders", "payments", "refunds", "expenses", "products", "categories", "stock-movements", "stock-flow", "deliveries", "services", "staff"]);
const isoDay = (date) => date.toLocaleDateString("en-CA", { timeZone: "Africa/Kigali" });
const shiftDay = (iso, days) => { const d = new Date(`${iso}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + days); return d.toISOString().slice(0, 10); };
const daysBetween = (from, to) => Math.round((new Date(`${to}T00:00:00Z`) - new Date(`${from}T00:00:00Z`)) / 86400000) + 1;
const MONEY_KEY = /amount|total|sales|revenue|cost|price|value|charges|paid|discount|fee|subtotal|spend|budget/i;
const fmtValue = (key, v) => (MONEY_KEY.test(key) ? money(v) : new Intl.NumberFormat("en-RW").format(Number(v ?? 0)));

function ReportChart({ rows, valueKey }) {
  const { preference } = useTheme();
  const data = rows.slice(0, 14).map((r) => ({
    label: String(r.day ?? r.name ?? r.number ?? r.metric ?? r.category ?? r.fullName ?? r.reference ?? r.sku ?? Object.values(r)[0] ?? ""),
    value: Number(r[valueKey] ?? 0),
  }));
  const axis = "rgb(var(--c-muted))";
  const grid = "rgb(var(--c-border))";
  return (
    <div className="h-64 w-full" key={`${preference}-${valueKey}`}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 5, right: 5, left: 0, bottom: 10 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={grid} />
          <XAxis dataKey="label" fontSize={10} tick={{ fill: axis }} tickLine={false} axisLine={false} interval={0} angle={-20} textAnchor="end" height={46} tickFormatter={(v) => String(v).slice(0, 14)} />
          <YAxis fontSize={11} width={64} tick={{ fill: axis }} tickLine={false} axisLine={false} tickFormatter={(v) => (Math.abs(v) >= 1000 ? `${Math.round(v / 1000)}k` : v)} />
          <Tooltip formatter={(v) => fmtValue(valueKey, v)} contentStyle={{ borderRadius: 12, border: `1px solid ${grid}`, background: "rgb(var(--c-card))", color: "rgb(var(--c-text))", fontSize: 12 }} />
          <Bar dataKey="value" name={words(valueKey)} fill="rgb(var(--c-text))" radius={[6, 6, 0, 0]} animationDuration={600} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function Reports() {
  const { can } = useAuth();
  const list = useApi("/admin/reports");
  const today = isoDay(new Date());
  const [name, setName] = useState("");
  const [period, setPeriod] = useState("monthly");
  const [custom, setCustom] = useState({ from: `${today.slice(0, 7)}-01`, to: today });
  const chosen = name || list.data?.[0];
  const isRange = RANGE_REPORTS.has(chosen);
  const range = useMemo(() => {
    if (period === "daily") return { from: today, to: today };
    if (period === "monthly") return { from: `${today.slice(0, 7)}-01`, to: today };
    if (period === "yearly") return { from: `${today.slice(0, 4)}-01-01`, to: today };
    return custom.from && custom.to && custom.from <= custom.to ? custom : { from: `${today.slice(0, 7)}-01`, to: today };
  }, [period, custom, today]);
  const prevRange = useMemo(() => {
    if (!isRange) return null;
    const len = daysBetween(range.from, range.to);
    const prevTo = shiftDay(range.from, -1);
    return { from: shiftDay(prevTo, -(len - 1)), to: prevTo };
  }, [isRange, range.from, range.to]);
  const rows = useApi(`/admin/reports/${chosen}`, isRange ? range : null, { enabled: !!chosen, placeholderData: (p) => p });
  const previous = useApi(`/admin/reports/${chosen}`, prevRange, { enabled: !!chosen && isRange && !!prevRange });
  const save = useAction((format) => adminApi.exportReport(chosen, format, isRange ? range : {}));

  const data = rows.data ?? [];
  const cols = data.length ? Object.keys(data[0]) : [];
  const numericKeys = cols.filter((k) => data.some((r) => typeof r[k] === "number"));
  const sum = (list) => Object.fromEntries(numericKeys.map((k) => [k, list.reduce((n, r) => n + Number(r[k] ?? 0), 0)]));
  const totals = sum(data);
  const prevTotals = previous.data ? sum(previous.data) : null;
  const chartKey = numericKeys.find((k) => /total|sales|revenue|amount|requests|units|balance|stock_in|stock_out|orders|times|jobs|paid/i.test(k)) ?? numericKeys[0];
  const periods = [["daily", "Daily"], ["monthly", "Monthly"], ["yearly", "Yearly"], ["custom", "Custom range"]];

  return (
    <>
      <PageHeader eyebrow="Business intelligence" title="Reports" subtitle="Live figures from your database. Export to PDF, Excel or CSV, or print a clean view.">
        {can("REPORT_EXPORT") && ["csv", "pdf", "xlsx"].map((f) => (
          <button key={f} type="button" className={cn("no-print", f === "pdf" ? "btn-primary btn-sm" : "btn-outline btn-sm")} disabled={!chosen || save.isPending} onClick={() => save.mutate(f)}><Download className="h-3.5 w-3.5" />Export {f.toUpperCase()}</button>
        ))}
        <button type="button" className="btn-outline btn-sm no-print" disabled={!chosen} onClick={() => window.print()}><Printer className="h-3.5 w-3.5" />Print</button>
      </PageHeader>
      <div className="card-flat mb-4 flex flex-wrap items-end gap-3 no-print">
        <label className="text-xs font-semibold text-ink-muted">Report
          <select className="input mt-1 min-w-52" value={chosen ?? ""} onChange={(e) => setName(e.target.value)}>{(list.data ?? []).map((n) => <option key={n} value={n}>{words(n)}</option>)}</select>
        </label>
        <div className="flex flex-wrap items-end gap-2">
          <span className="mb-2 block text-xs font-semibold text-ink-muted">Period</span>
          <div role="group" aria-label="Report period" className="flex flex-wrap gap-1.5">
            {periods.map(([key, label]) => (
              <button key={key} type="button" aria-pressed={period === key} onClick={() => setPeriod(key)}
                className={cn("btn-sm", period === key ? "btn-primary" : "btn-outline")}>{label}</button>
            ))}
          </div>
        </div>
        {period === "custom" ? (
          <>
            <label className="text-xs font-semibold text-ink-muted">From<input type="date" className="input mt-1" value={custom.from} onChange={(e) => setCustom({ ...custom, from: e.target.value })} /></label>
            <label className="text-xs font-semibold text-ink-muted">To<input type="date" className="input mt-1" value={custom.to} onChange={(e) => setCustom({ ...custom, to: e.target.value })} /></label>
          </>
        ) : (
          <p className="mb-2 text-xs text-ink-muted">{isRange ? `${range.from} to ${range.to}` : "All dates (current records)"}</p>
        )}
      </div>
      {period === "custom" && custom.from > custom.to && <p role="alert" className="mb-3 text-sm text-danger">The start date must be before or on the end date. Showing the current month instead.</p>}
      <p className="mb-3 text-xs text-ink-muted no-print">{isRange && prevRange ? `Compared with the previous period: ${prevRange.from} to ${prevRange.to}.` : "This report has no date range. Totals cover all current records."}</p>
      {save.isError && <p role="alert" className="mb-2 text-sm text-danger">Export failed. Try again.</p>}
      {chosen && (
        <Query q={rows} skeleton={<Loading label="Loading report" />}>
          {(loaded) => {
            const listRows = loaded ?? [];
            return (
              <>
                {numericKeys.length > 0 && (
                  <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                    {numericKeys.slice(0, 4).map((k) => {
                      const cur = totals[k] ?? 0;
                      const prev = prevTotals ? prevTotals[k] ?? 0 : null;
                      const diff = prev != null && prev !== 0 ? Math.round(((cur - prev) / Math.abs(prev)) * 100) : null;
                      const up = diff != null && diff >= 0;
                      return (
                        <div key={k} className="card-flat" data-total={k}>
                          <p className="text-2xs font-semibold uppercase tracking-wide text-ink-muted">{words(k)}</p>
                          <p className="mt-1 text-xl font-extrabold tracking-tight">{fmtValue(k, cur)}</p>
                          {isRange && prev != null && (
                            <p className={cn("mt-1 flex items-center gap-1 text-2xs font-semibold", up ? "text-success" : "text-danger")}>
                              {diff != null ? <>{up ? <ArrowUpRight className="h-3.5 w-3.5" /> : <ArrowDownRight className="h-3.5 w-3.5" />}{diff > 0 ? "+" : ""}{diff}% vs previous</> : "No previous period data"}
                            </p>
                          )}
                          {!isRange && <p className="mt-1 text-2xs text-ink-muted">All current records</p>}
                        </div>
                      );
                    })}
                  </div>
                )}
                {chartKey && listRows.length > 0 && (
                  <div className="card-flat mb-4">
                    <h2 className="mb-1 text-base font-bold">{words(chartKey)} by row</h2>
                    <p className="mb-2 text-xs text-ink-muted">Chart shows the first {Math.min(14, listRows.length)} row{listRows.length === 1 ? "" : "s"}.</p>
                    <ReportChart rows={listRows} valueKey={chartKey} />
                  </div>
                )}
                <Table rows={listRows} empty="No data for this period." rowKey={(r) => r.id ?? JSON.stringify(r)} columns={cols.map((key) => ({
                  key, label: words(key), render: (r) => (typeof r[key] === "number" && /amount|total|revenue|price|cost|value|charges|paid|discount|fee|sales/i.test(key) ? money(r[key]) : typeof r[key] === "boolean" ? <Badge value={r[key] ? "Yes" : "No"} tone={r[key] ? "green" : "grey"} /> : String(r[key] ?? "")),
                }))} />
              </>
            );
          }}
        </Query>
      )}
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
  const [roleFilter, setRoleFilter] = useState("");
  const [page, setPage] = useState(0);
  const [modal, setModal] = useState(null);
  const [confirmStatus, setConfirmStatus] = useState(null);
  const [confirmRole, setConfirmRole] = useState(null);
  const q = useApi("/admin/users", { q: search, role: roleFilter, page }, { placeholderData: (p) => p });
  const roles = useApi("/admin/roles", null, { retry: false });
  const act = useAction(({ method, url, body }) => api[method](url, body), () => { setModal(null); toast.success("Saved"); });
  const statusAct = useAction(({ id, status }) => adminApi.setUserStatus(id, status), () => { setConfirmStatus(null); toast.success("User status updated"); });
  const roleDelete = useAction((id) => adminApi.deleteRole(id), () => { setConfirmRole(null); toast.success("Role deleted"); });
  const roleOptions = roles.data?.roles.map((r) => ({ value: r.code, label: r.name })) ?? [];
  const confirmField = { name: "confirmPassword", type: "password", label: "Your password (to confirm)", wide: true };
  const statusVerb = { ACTIVE: "Reactivate", SUSPENDED: "Suspend", DEACTIVATED: "Deactivate" };
  return (
    <>
      <PageHeader eyebrow="Access control" title="Users and roles" subtitle="Create accounts, assign roles and control permissions.">
        <button type="button" className="btn-outline btn-sm" onClick={() => { act.reset(); setModal({ type: "new" }); }}>Add user</button>
        {can("ROLE_MANAGE") && <button type="button" className="btn-primary btn-sm" onClick={() => { act.reset(); setModal({ type: "role" }); }}>New role</button>}
      </PageHeader>
      <div className="mb-3 flex flex-wrap gap-2">
        <div className="relative max-w-xs flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
          <input className="input pl-9" aria-label="Search users" placeholder="Search by name, email or phone" value={search} onChange={(e) => { setSearch(e.target.value); setPage(0); }} />
        </div>
        <select className="input w-52" aria-label="Filter by role" value={roleFilter} onChange={(e) => { setRoleFilter(e.target.value); setPage(0); }}>
          <option value="">All roles</option>
          {(roles.data?.roles ?? []).map((r) => <option key={r.code} value={r.code}>{r.name}</option>)}
        </select>
      </div>
      <Alert action={act} />
      <Alert action={statusAct} />
      <Alert action={roleDelete} />
      <Query q={q} skeleton={<Loading />}>
        {(d) => (
          <>
            <Table rows={d.items} empty="No users found." columns={[
              { key: "fullName", label: "Name", render: (u) => <span className="font-semibold">{u.fullName}</span> }, { key: "email", label: "Email" }, { key: "phone", label: "Phone" },
              { key: "roles", label: "Roles", render: (u) => <span className="flex flex-wrap gap-1">{(u.roles ?? "").split(",").filter(Boolean).map((r) => <Badge key={r} value={r} tone={r === "SUPER_ADMIN" ? "cyan" : "grey"} />)}</span> },
              { key: "status", label: "Status", render: (u) => <Badge value={u.status} /> },
              { key: "actions", label: "Actions", render: (u) => (
                <div className="flex flex-wrap gap-1">
                  <button type="button" className="btn-outline btn-sm" onClick={() => { act.reset(); setModal({ type: "edit", user: u }); }}><Pencil className="h-3.5 w-3.5" />Edit</button>
                  <button type="button" className="btn-outline btn-sm" onClick={() => { act.reset(); setModal({ type: "reset", user: u }); }}><KeyRound className="h-3.5 w-3.5" />Reset password</button>
                  {can("ROLE_MANAGE") && <button type="button" className="btn-outline btn-sm" onClick={() => { act.reset(); setModal({ type: "assign", user: u }); }}>Roles</button>}
                  {["ACTIVE", "SUSPENDED", "DEACTIVATED"].filter((s) => s !== u.status).map((s) => <button key={s} type="button" className="btn-outline btn-sm" onClick={() => setConfirmStatus({ u, status: s })}>{statusVerb[s]}</button>)}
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
          <p className="mb-3 text-xs text-ink-muted">{can("ROLE_MANAGE") ? "Select a role to change its permission matrix. Custom roles can be deleted when no user has them." : "You can view roles but not change them."}</p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {roles.data.roles.map((r) => {
              const editable = can("ROLE_MANAGE") && r.code !== "SUPER_ADMIN";
              return (
                <div key={r.id} className="card-flat flex flex-col gap-2">
                  <button type="button" disabled={!editable} onClick={() => { act.reset(); setModal({ type: "perms", role: r }); }}
                    className={cn("text-left transition", editable ? "hover:-translate-y-0.5" : "cursor-default opacity-90")}>
                    <div className="flex items-center justify-between gap-2"><b className="text-sm">{r.name}</b>{r.code === "SUPER_ADMIN" && <span className="rounded-full bg-accent/20 px-2 py-0.5 text-2xs font-bold text-cyan-700 dark:text-accent">Full access</span>}{!r.system && <Badge value="Custom" tone="grey" />}</div>
                    <p className="mt-1 text-2xs text-ink-muted">{r.code}</p>
                    <p className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-brand"><ShieldCheck className="h-3.5 w-3.5" />{r.permissions ? r.permissions.split(",").filter(Boolean).length : 0} permission{r.permissions?.split(",").filter(Boolean).length === 1 ? "" : "s"}</p>
                  </button>
                  {can("ROLE_MANAGE") && !r.system && (
                    <button type="button" className="btn-danger btn-sm self-start" onClick={() => { roleDelete.reset(); setConfirmRole(r); }}><Trash2 className="h-3.5 w-3.5" />Delete role</button>
                  )}
                </div>
              );
            })}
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
      {modal?.type === "edit" && (
        <Modal title={`Edit ${modal.user.email}`} onClose={() => setModal(null)}>
          <Form action={act} values={modal.user} submitLabel="Save changes" onSubmit={(v) => act.mutate({ method: "put", url: `/admin/users/${modal.user.id}`, body: v })} fields={[
            { name: "fullName", required: true, label: "Full name" }, { name: "email", type: "email", required: true, label: "Email" },
            { name: "phone", type: "tel", label: "Phone (+2507XXXXXXXX)", wide: true },
          ]} />
        </Modal>
      )}
      {modal?.type === "reset" && (
        <Modal title={`Reset password for ${modal.user.email}`} onClose={() => setModal(null)}>
          <Form action={act} submitLabel="Reset password" onSubmit={(v) => act.mutate({ method: "post", url: `/admin/users/${modal.user.id}/reset-password`, body: v })} fields={[
            { name: "password", type: "password", required: true, minLength: 10, label: "New temporary password", wide: true, autoComplete: "new-password", note: "The user must sign in with this password. Their old sessions are closed." },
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
      <ConfirmDialog open={!!confirmRole} title={`Delete role ${confirmRole?.name ?? ""}?`} message="This custom role will be removed. Users must not have this role." confirmLabel="Delete role" busy={roleDelete.isPending}
        onClose={() => setConfirmRole(null)} onConfirm={() => roleDelete.mutate(confirmRole.id)} />
    </>
  );
}

function settingsField(r) {
  const base = { name: r.key, label: words(r.key), note: r.description, wide: true };
  if (r.key === "business_phone") return { ...base, label: "Business phone / WhatsApp", type: "tel", placeholder: "+2507XXXXXXXX", note: "The phone and WhatsApp buttons appear on the website only when this field is filled. Use the format +2507XXXXXXXX." };
  if (r.key === "whatsapp_number") return { ...base, label: "WhatsApp number", type: "tel", placeholder: "+2507XXXXXXXX", note: "Optional separate WhatsApp number. Leave empty to use the business phone." };
  if (r.key === "business_email") return { ...base, type: "email", placeholder: "info@baraka.rw" };
  if (r.key.startsWith("social_")) return { ...base, type: "url", placeholder: "https://..." };
  if (r.key === "vat_rate" || r.key === "reservation_minutes") return { ...base, type: "number" };
  return base;
}

export function Settings() {
  const q = useApi("/admin/settings");
  const save = useAction((v) => api.put("/admin/settings", v), () => toast.success("Settings saved"));
  return (
    <>
      <PageHeader eyebrow="Configuration" title="System settings" subtitle="Business details, contact details and social links shown on the storefront and on documents." />
      <div className="card-flat max-w-2xl">
        <Query q={q} skeleton={<Loading label="Loading settings" />}>
          {(rows) => rows.length === 0 ? <Empty message="No settings available." /> : (
            <Form action={save} values={Object.fromEntries(rows.map((r) => [r.key, r.value]))}
              onSubmit={(v) => save.mutate(Object.fromEntries(Object.entries(v).map(([k, x]) => [k, x ?? ""])))}
              fields={rows.map(settingsField)} />
          )}
        </Query>
      </div>
    </>
  );
}

export function AuditLog() {
  const { isSuperAdmin } = useAuth();
  const [page, setPage] = useState(0);
  const [filters, setFilters] = useState({ q: "", action: "", entity: "", from: "", to: "" });
  const q = useApi("/admin/audit-logs", { ...filters, page }, { enabled: isSuperAdmin, placeholderData: (p) => p });
  if (!isSuperAdmin) return <ErrorState message="Only a Super Admin can view the audit log." />;
  const setFilter = (key, value) => { setFilters((f) => ({ ...f, [key]: value })); setPage(0); };
  const rows = q.data?.items ?? [];
  const exportCsv = () => {
    const head = ["createdAt", "actor", "action", "entity", "entityId", "beforeValue", "afterValue"];
    const csv = [head.join(","), ...rows.map((r) => head.map((h) => `"${String(r[h] ?? "").replace(/"/g, '""')}"`).join(","))].join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const a = document.createElement("a"); a.href = url; a.download = "audit-log.csv"; a.click(); URL.revokeObjectURL(url);
    toast.success("Audit log page exported");
  };
  return (
    <>
      <PageHeader eyebrow="Security" title="Audit log" subtitle="Every sensitive staff action is recorded. Only a Super Admin can view this log.">
        <button type="button" className="btn-outline btn-sm" onClick={exportCsv} disabled={!rows.length}><Download className="h-3.5 w-3.5" />Export CSV</button>
      </PageHeader>
      <div className="card-flat mb-3 flex flex-wrap items-end gap-2">
        <div className="relative min-w-48 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
          <input className="input pl-9" placeholder="Search actor, action, entity or value" aria-label="Search audit log" value={filters.q} onChange={(e) => setFilter("q", e.target.value)} />
        </div>
        <input className="input w-40" placeholder="Action (e.g. ORDER)" aria-label="Filter by action" value={filters.action} onChange={(e) => setFilter("action", e.target.value)} />
        <input className="input w-40" placeholder="Entity (e.g. order)" aria-label="Filter by entity" value={filters.entity} onChange={(e) => setFilter("entity", e.target.value)} />
        <label className="text-2xs font-semibold text-ink-muted">From<input type="date" className="input mt-0.5 block w-36" value={filters.from} onChange={(e) => setFilter("from", e.target.value)} /></label>
        <label className="text-2xs font-semibold text-ink-muted">To<input type="date" className="input mt-0.5 block w-36" value={filters.to} onChange={(e) => setFilter("to", e.target.value)} /></label>
        <button type="button" className="btn-ghost btn-sm" onClick={() => { setFilters({ q: "", action: "", entity: "", from: "", to: "" }); setPage(0); }}>Clear</button>
      </div>
      <Query q={q} skeleton={<Loading />}>
        {(d) => (
          <>
            <Table rows={d.items} empty="No entries match." columns={[
              { key: "createdAt", label: "When", render: (r) => <span className="whitespace-nowrap text-xs">{when(r.createdAt)}</span> },
              { key: "actor", label: "Actor" }, { key: "action", label: "Action", render: (r) => <Badge value={r.action} tone="blue" /> }, { key: "entity", label: "Entity" }, { key: "entityId", label: "ID" },
              { key: "beforeValue", label: "Before", render: (r) => <code className="block max-w-48 truncate text-2xs text-ink-muted" title={r.beforeValue}>{r.beforeValue ?? "—"}</code> },
              { key: "afterValue", label: "After", render: (r) => <code className="block max-w-48 truncate text-2xs text-ink-muted" title={r.afterValue}>{r.afterValue ?? "—"}</code> },
            ]} />
            <Pager data={d} page={page} setPage={setPage} />
          </>
        )}
      </Query>
    </>
  );
}
