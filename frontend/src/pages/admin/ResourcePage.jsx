import { useState } from "react";
import { useParams } from "react-router-dom";
import { api, useApi, useAction } from "../../lib/api";
import { money, words } from "../../lib/format";
import { useAuth } from "../../lib/auth";
import { Alert, Badge, ErrorState, Modal, PageHeader, Pager, Query, Table } from "../../components/ui";
import { Form } from "../../components/Form";
import { RESOURCES } from "./resources";

/** Loads the choices for foreign-key selects. */
function useOptions(fields) {
  const needs = new Set(fields.map((f) => f.source).filter(Boolean));
  const store = useApi("/public/store", null, { enabled: needs.has("categories") || needs.has("brands") }).data;
  const stock = useApi("/admin/inventory", { q: "", page: 0 }, { enabled: needs.has("products") || needs.has("warehouses"), retry: false }).data;
  const suppliers = useApi("/admin/resources/suppliers", { size: 100 }, { enabled: needs.has("suppliers"), retry: false }).data;
  const lists = { categories: store?.categories, brands: store?.brands, products: stock?.products, warehouses: stock?.warehouses, suppliers: suppliers?.items };
  return fields.map((f) => (f.source ? { ...f, options: (lists[f.source] ?? []).map((o) => ({ value: String(o.id), label: o.name })) } : f));
}

function Editor({ name, def, row, onClose }) {
  const fields = useOptions(def.fields);
  const save = useAction((v) => (row.id ? api.put(`/admin/resources/${name}/${row.id}`, v) : api.post(`/admin/resources/${name}`, v)), onClose);
  const ready = fields.every((f) => !f.source || f.options.length || !f.required);
  return (
    <Modal title={`${row.id ? "Edit" : "New"} - ${def.title}`} onClose={onClose}>
      {!ready && <p className="mb-2 text-xs text-amber-800">Loading choices. If a list stays empty, add those records first.</p>}
      <Form key={String(ready)} fields={fields} values={row} action={save} onSubmit={(v) => save.mutate(v)} />
    </Modal>
  );
}

function Page({ name, def }) {
  const { can } = useAuth();
  const [page, setPage] = useState(0);
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState({ sort: "id", dir: "desc" });
  const [editing, setEditing] = useState(null);
  const q = useApi(`/admin/resources/${name}`, { q: search, page, ...sort }, { placeholderData: (p) => p });
  const remove = useAction((id) => api.del(`/admin/resources/${name}/${id}`));
  const receive = useAction(({ id, quantity }) => api.post(`/admin/inventory/purchases/${id}/receive`, { quantity }));
  const decide = useAction(({ id, approve }) => api.post(`/admin/expenses/${id}/decision`, { approve }));
  const keys = def.columns ?? def.fields.slice(0, 5).map((f) => f.name);
  const show = (key, v) => {
    if (typeof v === "boolean") return <Badge value={v ? "Yes" : "No"} tone={v ? "green" : "grey"} />;
    if (key === "status") return <Badge value={v} />;
    if (/price|cost|amount|fee|budget|spend/i.test(key)) return money(v);
    return String(v ?? "");
  };
  const columns = [
    ...keys.map((key) => ({ key, label: <button className="uppercase" onClick={() => setSort({ sort: key.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`), dir: sort.dir === "asc" ? "desc" : "asc" })}>{words(key)}</button>, render: (r) => show(key, r[key]) })),
    { key: "actions", label: "Actions", render: (r) => (
      <div className="flex flex-wrap gap-1">
        {can(def.update ?? def.permission) && <button className="btn-ghost btn-sm" onClick={() => setEditing(r)}>Edit</button>}
        {!def.noDelete && can(def.remove ?? def.permission) && <button className="btn-danger btn-sm" onClick={() => window.confirm("Deactivate this record?") && remove.mutate(r.id)}>Deactivate</button>}
        {name === "purchases" && can("STOCK_IN") && ["ORDERED", "PARTIAL"].includes(r.status) && <button className="btn-primary btn-sm" onClick={() => { const n = Number(window.prompt("Quantity received?", r.quantity - r.receivedQty)); if (n > 0) receive.mutate({ id: r.id, quantity: n }); }}>Receive goods</button>}
        {name === "expenses" && can("EXPENSE_APPROVE") && r.status === "PENDING" && <>
          <button className="btn-primary btn-sm" onClick={() => decide.mutate({ id: r.id, approve: true })}>Approve</button>
          <button className="btn-danger btn-sm" onClick={() => decide.mutate({ id: r.id, approve: false })}>Reject</button></>}
      </div>) },
  ];
  return (
    <>
      <PageHeader title={def.title}>
        <input className="input w-48" aria-label="Search" placeholder="Search" value={search} onChange={(e) => { setSearch(e.target.value); setPage(0); }} />
        {can(def.create ?? def.permission) && <button className="btn-primary" onClick={() => setEditing({})}>Add new</button>}
      </PageHeader>
      {[remove, receive, decide].map((a, i) => <Alert key={i} action={a} />)}
      <Query q={q}>{(d) => <><Table rows={d.items} columns={columns} empty="No records." /><Pager data={d} page={page} setPage={setPage} /></>}</Query>
      {editing && <Editor name={name} def={def} row={editing} onClose={() => setEditing(null)} />}
    </>
  );
}

export default function ResourcePage() {
  const { name } = useParams();
  const { can } = useAuth();
  const def = RESOURCES[name];
  if (!def) return <ErrorState message="Page not found." />;
  if (!can(def.permission)) return <ErrorState message="You do not have permission to view this page." />;
  return <Page key={name} name={name} def={def} />;
}
