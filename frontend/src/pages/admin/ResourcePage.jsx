import { useEffect, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { ArrowDown, ArrowUp, Download, Plus, Search } from "lucide-react";
import { toast } from "sonner";
import { api, useApi, useAction } from "../../lib/api";
import { money, words } from "../../lib/format";
import { useAuth } from "../../lib/auth";
import { Alert, Badge, ConfirmDialog, ErrorState, Loading, Modal, PageHeader, Pager, Query, Table } from "../../components/ui";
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
  const save = useAction((v) => (row.id ? api.put(`/admin/resources/${name}/${row.id}`, v) : api.post(`/admin/resources/${name}`, v)), () => { toast.success(row.id ? "Record updated" : "Record created"); onClose(); });
  const ready = fields.every((f) => !f.source || f.options.length || !f.required);
  return (
    <Modal title={`${row.id ? "Edit" : "New"} ${def.title.replace(/s$/, "")}`} onClose={onClose} size="lg">
      {!ready && <p className="mb-3 rounded-control border border-warning/40 bg-warning/10 px-3 py-2 text-xs text-ink-muted">Loading choices. If a list stays empty, add those records first.</p>}
      <Form key={String(ready)} fields={fields} values={row} action={save} onSubmit={(v) => save.mutate(v)} submitLabel={row.id ? "Save changes" : "Create record"} />
    </Modal>
  );
}

function ReceiveModal({ row, onClose, onReceive, busy }) {
  const [n, setN] = useState(String(row.quantity - row.receivedQty));
  return (
    <Modal title="Receive goods" onClose={onClose} size="sm">
      <p className="mb-3 text-sm text-ink-muted">Purchase order #{row.id}: {row.quantity} ordered, {row.receivedQty} already received.</p>
      <label className="label" htmlFor="recv-qty">Quantity received</label>
      <input id="recv-qty" type="number" min="1" max={row.quantity - row.receivedQty} className="input" value={n} onChange={(e) => setN(e.target.value)} />
      <div className="mt-4 flex justify-end gap-2">
        <button type="button" className="btn-outline btn-sm" onClick={onClose}>Cancel</button>
        <button type="button" className="btn-primary btn-sm" disabled={busy || Number(n) < 1} onClick={() => onReceive(Number(n))}>Receive into stock</button>
      </div>
    </Modal>
  );
}

function Page({ name, def }) {
  const { can } = useAuth();
  const [params, setParams] = useSearchParams();
  const [page, setPage] = useState(0);
  const [search, setSearch] = useState(params.get("q") ?? "");
  const [sort, setSort] = useState({ sort: "id", dir: "desc" });
  const [editing, setEditing] = useState(null);
  const [removing, setRemoving] = useState(null);
  const [receiving, setReceiving] = useState(null);
  const [deciding, setDeciding] = useState(null);
  const q = useApi(`/admin/resources/${name}`, { q: search, page, ...sort }, { placeholderData: (p) => p });
  const remove = useAction((id) => api.del(`/admin/resources/${name}/${id}`), () => { setRemoving(null); toast.success("Record deactivated"); });
  const publish = useAction(({ id, published }) => api.put(`/admin/resources/${name}/${id}`, { published }), (_d, v) => toast.success(v.published ? "Product published" : "Product unpublished"));
  const receive = useAction(({ id, quantity }) => api.post(`/admin/inventory/purchases/${id}/receive`, { quantity }), () => { setReceiving(null); toast.success("Goods received into stock"); });
  const decide = useAction(({ id, approve }) => api.post(`/admin/expenses/${id}/decision`, { approve }), () => { setDeciding(null); toast.success("Decision saved"); });

  useEffect(() => {
    if (params.get("new") === "1" && can(def.create ?? def.permission)) {
      setEditing({});
      const next = new URLSearchParams(params); next.delete("new"); setParams(next, { replace: true });
    }
  }, [params, setParams, can, def]);

  const keys = def.columns ?? def.fields.slice(0, 5).map((f) => f.name);
  const show = (key, v) => {
    if (typeof v === "boolean") return <Badge value={v ? "Yes" : "No"} tone={v ? "green" : "grey"} />;
    if (key === "status" || key === "condition") return <Badge value={v} />;
    if (/price|cost|amount|fee|budget|spend/i.test(key) && v != null) return money(v);
    return String(v ?? "");
  };
  const columns = [
    ...keys.map((key) => ({
      key, label: (
        <button type="button" className="inline-flex items-center gap-1 uppercase hover:text-brand" onClick={() => setSort({ sort: key.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`), dir: sort.dir === "asc" ? "desc" : "asc" })}>
          {words(key)}{sort.sort === key.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`) && (sort.dir === "asc" ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />)}
        </button>
      ), render: (r) => show(key, r[key]),
    })),
    {
      key: "actions", label: "Actions", render: (r) => (
        <div className="flex flex-wrap gap-1">
          {can(def.update ?? def.permission) && <button type="button" className="btn-outline btn-sm" onClick={() => { remove.reset(); setEditing(r); }}>Edit</button>}
          {name === "products" && can("PRODUCT_UPDATE") && <button type="button" className="btn-outline btn-sm" disabled={publish.isPending} onClick={() => publish.mutate({ id: r.id, published: !r.published })}>{r.published ? "Unpublish" : "Publish"}</button>}
          {!def.noDelete && can(def.remove ?? def.permission) && <button type="button" className="btn-danger btn-sm" onClick={() => setRemoving(r)}>Deactivate</button>}
          {name === "purchases" && can("STOCK_IN") && ["ORDERED", "PARTIAL"].includes(r.status) && <button type="button" className="btn-primary btn-sm" onClick={() => setReceiving(r)}>Receive goods</button>}
          {name === "expenses" && can("EXPENSE_APPROVE") && r.status === "PENDING" && (
            <>
              <button type="button" className="btn-primary btn-sm" onClick={() => setDeciding({ r, approve: true })}>Approve</button>
              <button type="button" className="btn-danger btn-sm" onClick={() => setDeciding({ r, approve: false })}>Reject</button>
            </>
          )}
        </div>
      ),
    },
  ];

  const exportCsv = () => {
    const rows = q.data?.items ?? [];
    if (!rows.length) return;
    const head = keys;
    const csv = [head.join(","), ...rows.map((r) => head.map((k) => `"${String(r[k] ?? "").replace(/"/g, '""')}"`).join(","))].join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const a = document.createElement("a"); a.href = url; a.download = `${name}.csv`; a.click(); URL.revokeObjectURL(url);
    toast.success("Exported current page as CSV");
  };

  return (
    <>
      <PageHeader eyebrow="Manage records" title={def.title} subtitle={`${q.data?.total ?? "…"} record${q.data?.total === 1 ? "" : "s"} in total`}>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
          <input className="input w-52 pl-9" aria-label="Search records" placeholder="Search records" value={search} onChange={(e) => { setSearch(e.target.value); setPage(0); }} />
        </div>
        <button type="button" className="btn-outline btn-sm" onClick={exportCsv} disabled={!q.data?.items?.length}><Download className="h-3.5 w-3.5" />Export CSV</button>
        {can(def.create ?? def.permission) && <button type="button" className="btn-primary btn-sm" onClick={() => { remove.reset(); setEditing({}); }}><Plus className="h-4 w-4" />Add new</button>}
      </PageHeader>
      {[remove, receive, decide, publish].map((a, i) => <Alert key={i} action={a} />)}
      <Query q={q} skeleton={<Loading label="Loading records" />}>
        {(d) => <><Table rows={d.items} columns={columns} empty="No records found." rowKey={(r) => r.id} /><Pager data={d} page={page} setPage={setPage} /></>}
      </Query>
      {editing && <Editor name={name} def={def} row={editing} onClose={() => setEditing(null)} />}
      {removing && <ConfirmDialog open title="Deactivate record?" message={`Deactivate ${def.title.replace(/s$/, "").toLowerCase()} #${removing.id}? It will no longer appear in active lists.`} confirmLabel="Deactivate" busy={remove.isPending} onClose={() => setRemoving(null)} onConfirm={() => remove.mutate(removing.id)} />}
      {receiving && <ReceiveModal row={receiving} busy={receive.isPending} onClose={() => setReceiving(null)} onReceive={(quantity) => receive.mutate({ id: receiving.id, quantity })} />}
      <ConfirmDialog open={!!deciding} title={deciding?.approve ? "Approve expense?" : "Reject expense?"} tone={deciding?.approve ? "primary" : "danger"} message={deciding ? `${deciding.approve ? "Approve" : "Reject"} ${money(deciding.r.amount ?? 0)} (${deciding.r.category ?? "expense"})?` : ""} confirmLabel="Confirm" busy={decide.isPending} onClose={() => setDeciding(null)} onConfirm={() => decide.mutate({ id: deciding.r.id, approve: deciding.approve })} />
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

