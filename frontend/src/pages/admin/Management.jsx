import { useState } from "react";
import { Link } from "react-router-dom";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { api, download, errorText, useApi, useAction } from "../../lib/api";
import { money, when, words } from "../../lib/format";
import { useAuth } from "../../lib/auth";
import { Alert, Badge, Empty, Modal, PageHeader, Pager, Query, Table } from "../../components/ui";
import { Form } from "../../components/Form";

const Stat = ({ label, value }) => <div className="card py-3"><p className="text-xs font-semibold text-slate-500">{label}</p><p className="text-xl font-extrabold">{value}</p></div>;

export function Dashboard() {
  const q = useApi("/admin/dashboard");
  return (
    <><PageHeader title="Dashboard" />
      <Query q={q}>{(d) => (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {Object.entries(d.counts).map(([k, v]) => <Stat key={k} label={words(k)} value={v} />)}
            {d.inventoryValue != null && <Stat label="Inventory value (at cost)" value={money(d.inventoryValue)} />}
          </div>
          {d.month && <>
            <h2 className="h2 mt-5">This month</h2>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">{d.month.map((m) => <Stat key={m.metric} label={words(m.metric)} value={m.metric === "order_count" ? Number(m.amount) : money(m.amount)} />)}</div>
            <div className="card mt-4"><h2 className="h2">Sales, last 30 days</h2>
              {d.trend.length === 0 ? <Empty message="No confirmed sales in this period." /> : (
                <ResponsiveContainer width="100%" height={240}><BarChart data={d.trend.map((t) => ({ ...t, total: Number(t.total) }))}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="day" fontSize={11} /><YAxis fontSize={11} width={70} />
                  <Tooltip formatter={(v) => money(v)} /><Bar dataKey="total" name="Sales" fill="#2563EB" radius={[4, 4, 0, 0]} />
                </BarChart></ResponsiveContainer>)}
            </div>
          </>}
        </>
      )}</Query></>
  );
}

export function Reports() {
  const { can } = useAuth();
  const list = useApi("/admin/reports");
  const [name, setName] = useState("");
  const [range, setRange] = useState({});
  const chosen = name || list.data?.[0];
  const rows = useApi(`/admin/reports/${chosen}`, range, { enabled: !!chosen });
  const save = useAction((format) => download(`/admin/reports/${chosen}`, `${chosen}.${format}`, { ...range, format }));
  const preset = (days) => {
    const iso = (d) => d.toLocaleDateString("en-CA", { timeZone: "Africa/Kigali" });
    setRange({ from: iso(new Date(Date.now() - (days - 1) * 86400000)), to: iso(new Date()) });
  };
  return (
    <>
      <PageHeader title="Reports">
        {can("REPORT_EXPORT") && ["pdf", "xlsx", "csv"].map((f) => <button key={f} className="btn-ghost" disabled={!chosen} onClick={() => save.mutate(f)}>Export {f.toUpperCase()}</button>)}
      </PageHeader>
      <div className="mb-3 flex flex-wrap items-end gap-2">
        <label className="label">Report<select className="input mt-1" value={chosen ?? ""} onChange={(e) => setName(e.target.value)}>{list.data?.map((n) => <option key={n} value={n}>{words(n)}</option>)}</select></label>
        <label className="label">From<input type="date" className="input mt-1" value={range.from ?? ""} onChange={(e) => setRange({ ...range, from: e.target.value || undefined })} /></label>
        <label className="label">To<input type="date" className="input mt-1" value={range.to ?? ""} onChange={(e) => setRange({ ...range, to: e.target.value || undefined })} /></label>
        {[["Today", 1], ["7 days", 7], ["30 days", 30], ["Year", 365]].map(([l, n]) => <button key={l} className="btn-ghost btn-sm mb-2" onClick={() => preset(n)}>{l}</button>)}
      </div>
      <p className="mb-2 text-xs text-slate-500">Without dates, date-based reports cover the current month.</p>
      {save.isError && <p role="alert" className="text-sm text-red-700">{errorText(save.error)}</p>}
      {chosen && <Query q={rows}>{(d) => <Table rows={d} empty="No data for this period." columns={Object.keys(d[0] ?? {}).map((key) => ({ key }))} />}</Query>}
    </>
  );
}

export function Refunds() {
  const { can } = useAuth();
  const q = useApi("/admin/refunds");
  const decide = useAction(({ id, approve }) => api.post(`/admin/refunds/${id}/decision`, { approve }));
  return (
    <><PageHeader title="Refunds" /><Alert action={decide} />
      <Query q={q}>{(rows) => <Table rows={rows} empty="No refunds." columns={[{ key: "number", label: "Order" }, { key: "amount", render: (r) => money(r.amount) }, { key: "reason" }, { key: "status", render: (r) => <Badge value={r.status} /> }, { key: "createdAt", label: "Date", render: (r) => when(r.createdAt) },
        { key: "actions", render: (r) => r.status === "PENDING" && can("REFUND_APPROVE") && <div className="flex gap-1">
          <button className="btn-primary btn-sm" onClick={() => window.confirm(`Approve ${money(r.amount)}?`) && decide.mutate({ id: r.id, approve: true })}>Approve</button>
          <button className="btn-danger btn-sm" onClick={() => decide.mutate({ id: r.id, approve: false })}>Reject</button></div> }]} />}</Query></>
  );
}

export function Users() {
  const { can } = useAuth();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [modal, setModal] = useState(null);
  const q = useApi("/admin/users", { q: search, page }, { placeholderData: (p) => p });
  const roles = useApi("/admin/roles", null, { retry: false });
  const act = useAction(({ method, url, body }) => api[method](url, body), () => setModal(null));
  const roleOptions = roles.data?.roles.map((r) => ({ value: r.code, label: r.name })) ?? [];
  const confirm = { name: "confirmPassword", type: "password", label: "Your password (to confirm)" };
  return (
    <>
      <PageHeader title="Users and roles">
        <input className="input w-48" aria-label="Search users" placeholder="Search" value={search} onChange={(e) => { setSearch(e.target.value); setPage(0); }} />
        <button className="btn-primary" onClick={() => { act.reset(); setModal({ type: "new" }); }}>Add user</button>
        {can("ROLE_MANAGE") && <button className="btn-ghost" onClick={() => { act.reset(); setModal({ type: "role" }); }}>New role</button>}
      </PageHeader>
      <Alert action={act} />
      <Query q={q}>{(d) => (<>
        <Table rows={d.items} columns={[{ key: "fullName" }, { key: "email" }, { key: "phone" }, { key: "roles" }, { key: "status", render: (u) => <Badge value={u.status} /> },
          { key: "actions", render: (u) => <div className="flex flex-wrap gap-1">
            {["ACTIVE", "SUSPENDED", "DEACTIVATED"].filter((s) => s !== u.status).map((s) => <button key={s} className="btn-ghost btn-sm" onClick={() => window.confirm(`Set ${u.email} to ${s}?`) && act.mutate({ method: "put", url: `/admin/users/${u.id}/status`, body: { status: s } })}>{{ ACTIVE: "Reactivate", SUSPENDED: "Suspend", DEACTIVATED: "Deactivate" }[s]}</button>)}
            {can("ROLE_MANAGE") && <button className="btn-ghost btn-sm" onClick={() => { act.reset(); setModal({ type: "assign", user: u }); }}>Roles</button>}
          </div> }]} />
        <Pager data={d} page={page} setPage={setPage} />
      </>)}</Query>
      {can("ROLE_MANAGE") && roles.data && <>
        <h2 className="h2 mt-6">Role permissions</h2>
        <div className="grid gap-2 md:grid-cols-3">{roles.data.roles.filter((r) => r.code !== "SUPER_ADMIN").map((r) => <button key={r.id} className="card text-left text-sm hover:border-brand" onClick={() => { act.reset(); setModal({ type: "perms", role: r }); }}><b>{r.name}</b><br /><span className="text-xs text-slate-500">{r.permissions ? r.permissions.split(",").length : 0} permissions</span></button>)}</div>
      </>}
      {modal?.type === "new" && <Modal title="New user" onClose={() => setModal(null)}>
        <Form action={act} onSubmit={({ role, ...v }) => act.mutate({ method: "post", url: "/admin/users", body: { ...v, roles: role ? [role] : [] } })} fields={[
          { name: "fullName", required: true }, { name: "email", type: "email", required: true }, { name: "phone", type: "tel" }, { name: "password", type: "password", required: true, minLength: 10 },
          ...(can("ROLE_MANAGE") ? [{ name: "role", type: "select", options: roleOptions }, confirm] : [])]} /></Modal>}
      {modal?.type === "role" && <Modal title="New role" onClose={() => setModal(null)}><Form action={act} onSubmit={(body) => act.mutate({ method: "post", url: "/admin/roles", body })} fields={[{ name: "code", required: true }, { name: "name", required: true }]} /></Modal>}
      {modal?.type === "assign" && <Picker title={`Roles for ${modal.user.email}`} options={roleOptions.map((o) => [o.value, o.label])} start={modal.user.roles?.split(",") ?? []} act={act} onClose={() => setModal(null)}
        save={(list, confirmPassword) => act.mutate({ method: "put", url: `/admin/users/${modal.user.id}/roles`, body: { roles: list, confirmPassword } })} />}
      {modal?.type === "perms" && <Picker title={`Permissions: ${modal.role.name}`} options={roles.data.permissions.map((p) => [p.code, words(p.code)])} start={modal.role.permissions.split(",").filter(Boolean)} act={act} onClose={() => setModal(null)}
        save={(list, confirmPassword) => act.mutate({ method: "put", url: `/admin/roles/${modal.role.id}/permissions`, body: { permissions: list, confirmPassword } })} />}
    </>
  );
}

function Picker({ title, options, start, save, act, onClose }) {
  const [selected, setSelected] = useState(start);
  const [password, setPassword] = useState("");
  return (
    <Modal title={title} onClose={onClose}>
      <div className="grid gap-1 sm:grid-cols-2">{options.map(([v, l]) => <label key={v} className="flex gap-2 text-sm"><input type="checkbox" checked={selected.includes(v)} onChange={(e) => setSelected(e.target.checked ? [...selected, v] : selected.filter((x) => x !== v))} />{l}</label>)}</div>
      <label className="label mt-3">Your password (to confirm)<input type="password" className="input mt-1" value={password} onChange={(e) => setPassword(e.target.value)} /></label>
      <Alert action={act} />
      <button className="btn-primary mt-2" disabled={!password || act.isPending} onClick={() => save(selected, password)}>Save</button>
    </Modal>
  );
}

export function Settings() {
  const q = useApi("/admin/settings");
  const save = useAction((v) => api.put("/admin/settings", v));
  return (
    <><PageHeader title="System settings" />
      <div className="card max-w-2xl"><Query q={q}>{(rows) => <Form action={save} values={Object.fromEntries(rows.map((r) => [r.key, r.value]))}
        onSubmit={(v) => save.mutate(Object.fromEntries(Object.entries(v).map(([k, x]) => [k, x ?? ""])))} fields={rows.map((r) => ({ name: r.key, label: r.description }))} />}</Query></div></>
  );
}

export function AuditLog() {
  const [page, setPage] = useState(0);
  const q = useApi("/admin/audit-logs", { page }, { placeholderData: (p) => p });
  return (
    <><PageHeader title="Audit log" />
      <Query q={q}>{(d) => <><Table rows={d.items} empty="No entries." columns={[{ key: "createdAt", label: "When", render: (r) => when(r.createdAt) }, { key: "actor" }, { key: "action" }, { key: "entity" }, { key: "entityId", label: "ID" },
        { key: "beforeValue", label: "Before", render: (r) => <code className="break-all text-xs">{r.beforeValue?.slice(0, 120)}</code> }, { key: "afterValue", label: "After", render: (r) => <code className="break-all text-xs">{r.afterValue?.slice(0, 120)}</code> }]} />
        <Pager data={d} page={page} setPage={setPage} /></>}</Query>
      <Link to="/admin" className="text-sm text-brand">Back to dashboard</Link></>
  );
}
