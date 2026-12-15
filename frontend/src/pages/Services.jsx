import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ExternalLink } from "lucide-react";
import { api, useApi, useAction } from "../lib/api";
import { money, when } from "../lib/format";
import { useAuth } from "../lib/auth";
import { Badge, Modal, Query, Table } from "../components/ui";
import { Form } from "../components/Form";

export function Services() {
  const q = useApi("/public/store");
  const { user } = useAuth();
  const navigate = useNavigate();
  const [chosen, setChosen] = useState(null);
  const send = useAction((v) => api.post("/service-requests", { ...v, serviceId: chosen.id }), (r) => navigate(`/requests/${r.data.id}`));
  return (
    <>
      <h1 className="h1">Digital Services Center</h1>
      <p className="my-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm"><b>Please note:</b> BARAKA helps you with these services. It is not an official representative of Irembo, RRA, RSSB, RDB, RURA or any government institution. Official fees are paid to the institution and are separate from our assistance charge.</p>
      <Query q={q}>{(s) => (
        <div className="grid gap-3 md:grid-cols-3">{s.services.map((v) => (
          <article key={v.id} className="card flex flex-col gap-2">
            {v.institution && <Badge value={v.institution} tone="grey" />}
            <h2 className="font-bold">{v.name}</h2><p className="text-sm text-slate-600">{v.description}</p>
            {v.officialUrl && <a className="flex items-center gap-1 text-sm text-brand" href={v.officialUrl} target="_blank" rel="noreferrer">Official website <ExternalLink className="h-3 w-3" /></a>}
            <p className="mt-auto font-bold">From {money(v.price)}</p>
            {user ? <button className="btn-primary btn-sm" onClick={() => { send.reset(); setChosen(v); }}>Request help</button> : <Link className="btn-ghost btn-sm" to="/login">Sign in to request</Link>}
          </article>))}</div>
      )}</Query>
      {chosen && <Modal title={chosen.name} onClose={() => setChosen(null)}>
        <p className="mb-3 text-xs text-slate-500">Do not write passwords or national ID numbers here.</p>
        <Form action={send} submitLabel="Send request" onSubmit={(v) => send.mutate(v)} fields={[{ name: "details", label: "What do you need?", type: "textarea", required: true }]} />
      </Modal>}
    </>
  );
}

function Check({ title, url, codeLabel, render }) {
  const look = useAction((v) => api.post(url, v));
  return (
    <div className="card"><h2 className="h2">{title}</h2>
      <Form action={look} submitLabel="Check" onSubmit={(v) => look.mutate(v)} fields={[{ name: "code", label: codeLabel, required: true }, { name: "phone", type: "tel", required: true }]} />
      {look.data?.data && <p className="mt-2 text-sm">{render(look.data.data)}</p>}
    </div>
  );
}

function Ticket({ id, onClose }) {
  const q = useApi(`/tickets/${id}`);
  const { can } = useAuth();
  const reply = useAction((v) => api.post(`/tickets/${id}/messages`, v));
  const manage = useAction((v) => api.put(`/tickets/${id}`, v));
  return (
    <Modal title={`Ticket #${id}`} onClose={onClose}>
      <Query q={q}>{(t) => (<>
        <p className="mb-2 font-semibold">{t.subject} <Badge value={t.status} /></p>
        {t.messages.map((m, i) => <p key={i} className="mb-2 text-sm"><b>{m.author}</b> <span className="text-xs text-slate-400">{when(m.createdAt)}</span><br />{m.body}</p>)}
        <Form key={t.messages.length} action={reply} submitLabel="Reply" onSubmit={(v) => reply.mutate(v)} fields={[{ name: "body", label: "Reply", type: "textarea", required: true }]} />
        {can("SUPPORT_HANDLE") && <div className="mt-4 border-t pt-3"><Form key={t.status} values={t} action={manage} submitLabel="Update ticket" onSubmit={(v) => manage.mutate(v)} fields={[
          { name: "status", type: "select", options: ["OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED"] }, { name: "priority", type: "select", options: ["LOW", "NORMAL", "HIGH", "URGENT"] }]} /></div>}
      </>)}</Query>
    </Modal>
  );
}

export function Tickets() {
  const q = useApi("/tickets");
  const [open, setOpen] = useState(null);
  return (
    <>
      <Query q={q}>{(rows) => <Table rows={rows} empty="No tickets." columns={[
        { key: "subject", render: (r) => <button className="font-semibold text-brand" onClick={() => setOpen(r.id)}>{r.subject}</button> },
        { key: "status", render: (r) => <Badge value={r.status} /> }, { key: "priority" }, { key: "slaDueAt", label: "Reply due", render: (r) => when(r.slaDueAt) }]} />}</Query>
      {open && <Ticket id={open} onClose={() => setOpen(null)} />}
    </>
  );
}

export function Support() {
  const { user } = useAuth();
  const create = useAction((v) => api.post("/tickets", v));
  return (
    <div className="space-y-4">
      <h1 className="h1">Support</h1>
      <div className="grid gap-3 md:grid-cols-2">
        <Check title="Repair progress" url="/public/repair-status" codeLabel="Repair reference" render={(d) => `${d.device}: ${d.status}, cost ${money(d.cost)}`} />
        <Check title="Warranty check" url="/public/warranty-status" codeLabel="Serial number" render={(d) => `${d.name}: ${d.active ? "under warranty until" : "warranty ended"} ${d.endsOn}`} />
      </div>
      {user ? (<>
        <div className="card"><h2 className="h2">Open a ticket</h2><Form key={create.submittedAt} action={create} submitLabel="Send" onSubmit={(v) => create.mutate(v)} fields={[{ name: "subject", required: true, wide: true }, { name: "body", label: "How can we help?", type: "textarea", required: true }]} /></div>
        <h2 className="h2">My tickets</h2><Tickets />
      </>) : <p className="card text-sm"><Link className="text-brand" to="/login">Sign in</Link> to open a support ticket.</p>}
    </div>
  );
}
