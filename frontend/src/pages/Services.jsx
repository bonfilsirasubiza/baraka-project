import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { AlertCircle, ArrowLeft, ArrowRight, Building2, CheckCircle2, ClipboardList, ExternalLink, FilePen, FileText, Landmark, Loader2, MessageSquare, Printer, Send, ShieldCheck, Wrench } from "lucide-react";
import { api, useApi, useAction } from "../lib/api";
import { serviceApi } from "../services";
import { money, when } from "../lib/format";
import { useAuth } from "../lib/auth";
import { cn } from "../lib/cn";
import { Badge, Empty, ErrorState, Loading, Modal, PageHeader, Query, Stepper, Table } from "../components/ui";
import { Form } from "../components/Form";

const ICONS = [
  [/scan|typing|cv/i, FilePen], [/print|copy|photo/i, Printer], [/rra|tax/i, Landmark], [/rssb|social|pension/i, ShieldCheck], [/irembo/i, ClipboardList],
];

function iconFor(name) {
  return ICONS.find(([re]) => re.test(name ?? ""))?.[1] ?? FileText;
}

function RequestFlow({ service, existing, onClose }) {
  const navigate = useNavigate();
  const [details, setDetails] = useState(existing?.details ?? "");
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState("");
  const [review, setReview] = useState(false);
  const send = useAction((body) => serviceApi.create(body), (r) => navigate(`/requests/${r.data.id}`));
  const next = () => {
    if (details.trim().length < 10) { setError("Please describe what you need in at least 10 characters."); return; }
    setError(""); setReview(true);
  };
  return (
    <Modal title={service.name} onClose={onClose} size="lg">
      <div className="mb-4"><Stepper steps={["Details", "Review & submit"]} current={review ? 1 : 0} /></div>
      {!review ? (
        <div className="space-y-4">
          <div className="flex items-start gap-2 rounded-control bg-elevated px-3 py-2 text-xs text-ink-muted">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
            <span>Do not write passwords or bank PINs here. BARAKA is a private assistance service, not an official government platform. Official fees are paid separately to the institution.</span>
          </div>
          <div>
            <label htmlFor="service-details" className="label">What do you need? <span className="text-danger">*</span></label>
            <textarea id="service-details" rows={5} className={cn("input", error && "border-danger")} value={details} onChange={(e) => { setDetails(e.target.value); setError(""); }} placeholder="Example: I need help renewing my RSSB registration. My full names are… and I can share my documents after you reply." />
            {error && <p role="alert" className="mt-1 text-xs font-medium text-danger">{error}</p>}
            <p className="mt-1 text-2xs text-ink-muted">{details.trim().length} / 4000 characters · you can upload documents on the next screen.</p>
          </div>
          <button type="button" className="btn-primary" onClick={next} disabled={details.length > 4000}>Continue <ArrowRight className="h-4 w-4" /></button>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="card-flat bg-elevated text-sm">
            <p className="text-2xs font-bold uppercase tracking-wide text-ink-muted">Service</p>
            <p className="font-bold">{service.name} {service.institution && <span className="text-ink-muted">· {service.institution}</span>}</p>
            {service.description && <p className="mt-1 text-ink-muted">{service.description}</p>}
            <p className="mt-3 text-2xs font-bold uppercase tracking-wide text-ink-muted">Your request</p>
            <p className="whitespace-pre-line">{details}</p>
          </div>
          <div className="flex items-center justify-between rounded-control border border-line px-3 py-2.5 text-sm">
            <span className="text-ink-muted">Service charge</span><strong className="text-lg">{money(service.price)}</strong>
          </div>
          <p className="text-xs text-ink-muted">The charge is confirmed by our team before work starts. Official government or institution fees are separate if they apply.</p>
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" className="mt-0.5 h-4 w-4 accent-brand" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
            <span>I understand BARAKA is a private assistance service and not an official government platform.</span>
          </label>
          {send.isError && <p role="alert" className="rounded-control bg-danger/10 px-3 py-2 text-sm text-danger">{send.error?.response?.data?.message ?? "Could not send the request. Try again."}</p>}
          <div className="flex flex-wrap justify-between gap-2">
            <button type="button" className="btn-outline" onClick={() => setReview(false)}><ArrowLeft className="h-4 w-4" />Edit details</button>
            <button type="button" className="btn-primary" disabled={!agreed || send.isPending} onClick={() => send.mutate({ serviceId: service.id, details: details.trim() })}>
              {send.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}{send.isPending ? "Submitting…" : "Submit request"}
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
}

export function Services() {
  const q = useApi("/public/store");
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const [chosen, setChosen] = useState(null);
  const fromQuery = q.data?.services.find((s) => String(s.id) === params.get("service"));
  const active = chosen ?? fromQuery ?? null;

  const close = () => { setChosen(null); if (params.get("service")) { const next = new URLSearchParams(params); next.delete("service"); setParams(next, { replace: true }); } };

  return (
    <>
      <PageHeader eyebrow="Digital Services Center" title="Paperwork made easy" subtitle="Friendly assistance with online applications, printing and official documents." />
      <div role="note" className="mb-6 flex items-start gap-3 rounded-card border border-warning/40 bg-warning/10 p-4 text-sm">
        <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-warning" />
        <p><b>Please note:</b> BARAKA is a private business that helps you with these services. It is not an official government platform and not an official representative of Irembo, RRA, RSSB, RDB, RURA or any government institution. Official fees are paid to the institution and are separate from our assistance charge.</p>
      </div>

      <Query q={q} skeleton={<div className="grid gap-3 md:grid-cols-3">{Array.from({ length: 6 }, (_, i) => <div key={i} className="card-flat space-y-2"><div className="skeleton h-10 w-10" /><div className="skeleton h-4 w-2/3" /><div className="skeleton h-12 w-full" /><div className="skeleton h-8 w-full" /></div>)}</div>}>
        {(s) => s.services.length === 0 ? <Empty icon={FileText} message="Services are being updated. Contact support for help." /> : (
          <>
            <div className="mb-4 flex items-center gap-2"><Building2 className="h-4 w-4 text-brand" /><p className="text-sm text-ink-muted">{s.services.length} service{s.services.length === 1 ? "" : "s"} available</p></div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {s.services.map((v) => {
                const Icon = iconFor(v.name);
                return (
                  <article key={v.id} className="card group flex flex-col transition duration-200 hover:-translate-y-0.5 hover:border-brand/40 hover:shadow-e2">
                    <div className="flex items-start justify-between gap-2">
                      <span className="grid h-12 w-12 place-items-center rounded-card bg-gradient-to-br from-brand/15 to-accent/15 text-brand"><Icon className="h-6 w-6" /></span>
                      {v.institution && <Badge value={v.institution} tone="grey" />}
                    </div>
                    <h2 className="mt-3 text-base font-bold">{v.name}</h2>
                    <p className="mt-1 flex-1 text-sm leading-relaxed text-ink-muted">{v.description}</p>
                    {v.officialUrl && (
                      <a className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-brand hover:underline" href={v.officialUrl} target="_blank" rel="noreferrer">Official website <ExternalLink className="h-3 w-3" /></a>
                    )}
                    <div className="mt-4 flex items-center justify-between gap-2 border-t border-line pt-3">
                      <span><span className="block text-2xs text-ink-muted">Assistance charge</span><strong className="text-lg">{money(v.price)}</strong></span>
                      {user ? <button type="button" className="btn-primary btn-sm" onClick={() => { setChosen(v); }}>Request service</button>
                        : <Link className="btn-outline btn-sm" to="/login" state={{ from: `/services?service=${v.id}` }}>Sign in to request</Link>}
                    </div>
                  </article>
                );
              })}
            </div>
            <section className="mt-8 grid gap-3 md:grid-cols-3">
              {[["1. Send your request", "Choose a service and describe what you need."], ["2. Upload documents", "Add clear photos or PDFs on your request page."], ["3. Pay and collect", "We confirm the charge, do the work and keep you updated."]].map(([t, d]) => (
                <div key={t} className="card-flat"><p className="font-bold">{t}</p><p className="mt-1 text-sm text-ink-muted">{d}</p></div>
              ))}
            </section>
          </>
        )}
      </Query>
      {active && user && <RequestFlow service={active} onClose={close} />}
    </>
  );
}

function Check({ title, url, codeLabel, icon: Icon, hint, render }) {
  const look = useAction((v) => api.post(url, v));
  return (
    <div className="card-flat">
      <h2 className="flex items-center gap-2 text-base font-bold"><Icon className="h-5 w-5 text-brand" />{title}</h2>
      {hint && <p className="mt-1 text-xs text-ink-muted">{hint}</p>}
      <div className="mt-3">
        <Form action={look} submitLabel="Check" onSubmit={(v) => look.mutate(v)} fields={[{ name: "code", label: codeLabel, required: true, wide: true }, { name: "phone", type: "tel", required: true, wide: true, label: "Phone (+2507XXXXXXXX)" }]} />
      </div>
      {look.data?.data && (
        <div role="status" className="mt-3 rounded-control border border-success/30 bg-success/10 px-3 py-2 text-sm text-ink">
          {render(look.data.data)}
        </div>
      )}
    </div>
  );
}

function Ticket({ id, onClose }) {
  const q = useApi(`/tickets/${id}`);
  const { can } = useAuth();
  const reply = useAction((v) => serviceApi.replyTicket(id, v));
  const manage = useAction((v) => serviceApi.updateTicket(id, v));
  return (
    <Modal title={`Ticket #${id}`} onClose={onClose}>
      <Query q={q}>
        {(t) => (
          <>
            <p className="mb-3 flex flex-wrap items-center gap-2 text-base font-bold">{t.subject} <Badge value={t.status} /> <Badge value={t.priority} tone={t.priority === "URGENT" || t.priority === "HIGH" ? "red" : "grey"} /></p>
            <ul className="mb-4 space-y-2">
              {t.messages.map((m, i) => (
                <li key={i} className="rounded-card bg-elevated px-3 py-2 text-sm">
                  <p className="mb-0.5 flex justify-between gap-2 text-2xs font-bold text-ink-muted"><span>{m.author}</span><span>{when(m.createdAt)}</span></p>
                  <p className="whitespace-pre-line">{m.body}</p>
                </li>
              ))}
            </ul>
            <Form key={t.messages.length} action={reply} submitLabel="Reply" onSubmit={(v) => reply.mutate(v)} fields={[{ name: "body", label: "Reply", type: "textarea", required: true }]} />
            {can("SUPPORT_HANDLE") && (
              <div className="mt-4 border-t border-line pt-4">
                <h3 className="mb-2 text-sm font-bold">Staff actions</h3>
                <Form key={t.status + t.priority} values={t} action={manage} submitLabel="Update ticket" onSubmit={(v) => manage.mutate(v)} fields={[
                  { name: "status", type: "select", label: "Status", options: ["OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED"].map((s) => ({ value: s, label: s === "IN_PROGRESS" ? "In progress" : s[0] + s.slice(1).toLowerCase() })) },
                  { name: "priority", type: "select", label: "Priority", options: ["LOW", "NORMAL", "HIGH", "URGENT"].map((s) => ({ value: s, label: s[0] + s.slice(1).toLowerCase() })) },
                ]} />
              </div>
            )}
          </>
        )}
      </Query>
    </Modal>
  );
}

export function Tickets() {
  const q = useApi("/tickets");
  const [open, setOpen] = useState(null);
  return (
    <>
      <Query q={q} skeleton={<Loading label="Loading tickets" />}>
        {(rows) => (
          <Table rows={rows} empty="No support tickets yet." columns={[
            { key: "subject", label: "Subject", render: (r) => <button type="button" className="text-left font-semibold text-brand hover:underline" onClick={() => setOpen(r.id)}>{r.subject}</button> },
            { key: "status", label: "Status", render: (r) => <Badge value={r.status} /> },
            { key: "priority", label: "Priority" },
            { key: "slaDueAt", label: "Reply due", render: (r) => when(r.slaDueAt) },
            { key: "actions", label: "", render: (r) => <button type="button" className="btn-outline btn-sm" onClick={() => setOpen(r.id)}>Open</button> },
          ]} />
        )}
      </Query>
      {open && <Ticket id={open} onClose={() => setOpen(null)} />}
    </>
  );
}

export function Support() {
  const { user } = useAuth();
  const create = useAction((v) => serviceApi.createTicket(v));
  return (
    <>
      <PageHeader eyebrow="We are here to help" title="Support center" subtitle="Check a repair or warranty, or talk to our team." />

      <div className="grid gap-4 md:grid-cols-2">
        <Check title="Repair progress" url="/public/repair-status" codeLabel="Repair reference" icon={Wrench} hint="Enter the reference on your repair receipt."
          render={(d) => <><b>{d.device}</b>: {d.status?.replace(/_/g, " ").toLowerCase()}, repair cost {money(d.cost)}.</>} />
        <Check title="Warranty check" url="/public/warranty-status" codeLabel="Serial number" icon={ShieldCheck} hint="Find the serial number on the product box or receipt."
          render={(d) => <><b>{d.name}</b>: {d.active ? "under warranty until" : "warranty ended"} {d.endsOn}.</>} />
      </div>

      <section className="mt-8">
        <h2 className="h2">Talk to support</h2>
        {user ? (
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
            <div className="card-flat">
              <h3 className="mb-1 flex items-center gap-2 font-bold"><MessageSquare className="h-4 w-4 text-brand" />Open a ticket</h3>
              <p className="mb-3 text-xs text-ink-muted">Tell us what happened. We reply during working hours.</p>
              <Form key={create.submittedAt} action={create} submitLabel="Send ticket" onSubmit={(v) => create.mutate(v)} fields={[
                { name: "subject", label: "Subject", required: true, wide: true },
                { name: "body", label: "How can we help?", type: "textarea", required: true, wide: true },
              ]} />
            </div>
            <div>
              <h3 className="mb-2 font-bold">My tickets</h3>
              <Tickets />
            </div>
          </div>
        ) : (
          <div className="card-flat text-sm">Please <Link className="link" to="/login">sign in</Link> to open a support ticket. You can still check repair and warranty status above.</div>
        )}
      </section>

      <section className="mt-10 grid gap-4 md:grid-cols-3">
        <article id="delivery" className="card-flat scroll-mt-36 text-sm">
          <h2 className="mb-2 flex items-center gap-2 text-base font-bold"><CheckCircle2 className="h-5 w-5 text-brand" />Delivery information</h2>
          <p className="text-ink-muted">We deliver from our Huye store to districts across Rwanda. Fees and delivery times depend on your zone and are shown at checkout before you pay. For deliveries you receive a code: give it to the rider only after you receive your goods.</p>
        </article>
        <article id="privacy" className="card-flat scroll-mt-36 text-sm">
          <h2 className="mb-2 flex items-center gap-2 text-base font-bold"><ShieldCheck className="h-5 w-5 text-brand" />Privacy</h2>
          <p className="text-ink-muted">We keep your personal data private and use it only to process orders and requests. You can download your data or ask us to delete your account from the Profile &amp; privacy tab in your account. We never ask for account passwords for Irembo, RRA or other services.</p>
        </article>
        <article id="terms" className="card-flat scroll-mt-36 text-sm">
          <h2 className="mb-2 flex items-center gap-2 text-base font-bold"><FileText className="h-5 w-5 text-brand" />Terms of service</h2>
          <p className="text-ink-muted">Prices are shown in RWF. Stock, discounts and totals are confirmed when you place an order. Digital services are an assistance service by BARAKA; official institution fees are separate. BARAKA is not an official government platform.</p>
        </article>
      </section>
    </>
  );
}

export { Empty, ErrorState };
