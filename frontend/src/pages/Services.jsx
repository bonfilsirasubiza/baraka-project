import { useState } from "react";
import { motion } from "framer-motion";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  AlertCircle, ArrowLeft, ArrowRight, Building2, CheckCircle2, Cog, FileText, Landmark,
  Loader2, MessageSquare, Receipt, Send, ShieldCheck, Wallet, Wrench,
} from "lucide-react";
import { api, useApi, useAction } from "../lib/api";
import { serviceApi } from "../services";
import { money, when } from "../lib/format";
import { useAuth } from "../lib/auth";
import { cn } from "../lib/cn";
import { Badge, Empty, ErrorState, Loading, Modal, PageHeader, Query, Stepper, Table } from "../components/ui";
import { Form } from "../components/Form";
import TiltCard from "../components/TiltCard";
import { Stagger, StaggerItem, Reveal } from "../components/Reveal";

/* The only services shown. Kept in sync with the database (digital_services).
   The list is easy to extend: add one service in the database and one line here.
   No fixed prices: the shop confirms the price after the request. */
const SERVICE_META = [
  { name: "Irembo", icon: FileText, desc: "Online applications help." },
  { name: "RRA", icon: Receipt, desc: "Declaration and payment." },
  { name: "RDB", icon: Building2, desc: "Business registration and more." },
  { name: "RSSB", icon: ShieldCheck, desc: "Social security help." },
  { name: "RURA", icon: Cog, desc: "Motorcycle authorisation and more." },
  { name: "Bank Agent", icon: Landmark, desc: "BK, BPR, Equity, I&M and others." },
  { name: "Mobile Money", icon: Wallet, desc: "Mobile Money help." },
];

const metaFor = (name) => SERVICE_META.find((s) => s.name === name) || { icon: FileText, desc: "" };

function RequestFlow({ service, onClose }) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [details, setDetails] = useState("");
  const [phone, setPhone] = useState(user?.phone || "");
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState("");
  const [review, setReview] = useState(false);
  const [sent, setSent] = useState(false);
  const send = useAction((body) => serviceApi.create(body), (r) => {
    setSent(true);
    window.setTimeout(() => navigate(`/requests/${r.data.id}`), 900);
  });
  const next = () => {
    if (phone.trim().length < 7) { setError("Please enter a phone number we can call you on."); return; }
    if (details.trim().length < 10) { setError("Please describe what you need in at least 10 characters."); return; }
    setError(""); setReview(true);
  };
  if (sent) {
    return (
      <Modal title="Request a service" onClose={onClose} size="lg">
        <div role="status" className="flex flex-col items-center gap-3 py-10 text-center">
          <motion.span initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 260, damping: 18 }}
            className="grid h-16 w-16 place-items-center rounded-full bg-elevated">
            <CheckCircle2 className="h-8 w-8 text-ink" strokeWidth={1.75} aria-hidden="true" />
          </motion.span>
          <p className="font-bold">Request sent</p>
          <p className="text-sm text-ink-muted">We will call you to confirm the price before any work starts.</p>
        </div>
      </Modal>
    );
  }
  return (
    <Modal title="Request a service" onClose={onClose} size="lg">
      <div className="mb-4"><Stepper steps={["Your details", "Review & submit"]} current={review ? 1 : 0} /></div>
      {!review ? (
        <div className="space-y-4">
          <div className="flex items-start gap-2 rounded-control bg-elevated px-3 py-2 text-xs text-ink-muted">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
            <span>Price depends on the service you need. We confirm the price with you before any work starts. Do not write passwords or bank PINs here. BARAKA is a private assistance service, not an official government platform.</span>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="service-name" className="label">Your name</label>
              <input id="service-name" className="input" value={user?.fullName || ""} readOnly placeholder="Signed in name" />
            </div>
            <div>
              <label htmlFor="service-phone" className="label">Phone <span className="text-danger">*</span></label>
              <input id="service-phone" type="tel" autoComplete="tel" className={cn("input", error && !phone.trim() && "border-danger")} value={phone} onChange={(e) => { setPhone(e.target.value); setError(""); }} placeholder="+2507XXXXXXXX" />
            </div>
          </div>
          <div>
            <label htmlFor="service-type" className="label">Service type</label>
            <input id="service-type" className="input" value={service.name} readOnly />
          </div>
          <div>
            <label htmlFor="service-details" className="label">What do you need? <span className="text-danger">*</span></label>
            <textarea id="service-details" rows={4} className={cn("input", error && "border-danger")} value={details} onChange={(e) => { setDetails(e.target.value); setError(""); }} placeholder="Example: I need help renewing my RSSB registration. My full names are… and I can bring my documents to the shop." />
            {error && <p role="alert" className="mt-1 text-xs font-medium text-danger">{error}</p>}
            <p className="mt-1 text-2xs text-ink-muted">{details.trim().length} / 4000 characters · you can upload documents on the next screen.</p>
          </div>
          <button type="button" className="btn-primary" onClick={next} disabled={details.length > 4000}>Continue <ArrowRight className="h-4 w-4" /></button>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="card-flat bg-elevated text-sm">
            <p className="text-2xs font-bold uppercase tracking-wide text-ink-muted">Service</p>
            <p className="font-bold">{service.name}</p>
            <p className="mt-1 text-ink-muted">Name: {user?.fullName || "you"} · Phone: {phone}</p>
            <p className="mt-3 text-2xs font-bold uppercase tracking-wide text-ink-muted">Your request</p>
            <p className="whitespace-pre-line">{details}</p>
          </div>
          <p className="text-sm text-ink-muted">Price depends on the service you need. We will call you to confirm the price before work starts. Official institution fees are separate if they apply.</p>
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" className="mt-0.5 h-4 w-4 accent-ink" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
            <span>I understand BARAKA is a private assistance service and not an official government platform.</span>
          </label>
          {send.isError && <p role="alert" className="rounded-control bg-danger/10 px-3 py-2 text-sm text-danger">{send.error?.response?.data?.message ?? "Could not send the request. Try again."}</p>}
          <div className="flex flex-wrap justify-between gap-2">
            <button type="button" className="btn-outline" onClick={() => setReview(false)}><ArrowLeft className="h-4 w-4" />Edit details</button>
            <button type="button" className="btn-primary" disabled={!agreed || send.isPending} onClick={() => send.mutate({ serviceId: service.id, details: `Phone: ${phone.trim()}\n\n${details.trim()}` })}>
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
      <PageHeader eyebrow="Services" title="Services" subtitle="Irembo, RRA, RDB, RSSB, RURA, bank agent and Mobile Money. Price depends on the service you need — we confirm it after your request." />
      <div role="note" className="mb-6 flex items-start gap-3 rounded-card border border-line bg-elevated p-4 text-sm">
        <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-ink-muted" />
        <p>BARAKA is a private business that helps you with these services. It is not an official government platform. Official fees, if any, are paid to the institution.</p>
      </div>

      <Query q={q} skeleton={<div className="grid gap-3 md:grid-cols-3">{Array.from({ length: 6 }, (_, i) => <div key={i} className="card-flat space-y-2"><div className="skeleton h-10 w-10" /><div className="skeleton h-4 w-2/3" /><div className="skeleton h-12 w-full" /><div className="skeleton h-8 w-full" /></div>)}</div>}>
        {(s) => {
          /* Only the seven listed services, matched by name. No prices are shown. */
          const listed = SERVICE_META.map((m) => (s.services || []).find((v) => v.name === m.name)).filter(Boolean);
          return listed.length === 0 ? <Empty icon={FileText} message="Services are being updated. Contact support for help." /> : (
          <>
            <Stagger id="services-list" className="grid scroll-mt-32 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {listed.map((v) => {
                const meta = metaFor(v.name); const Icon = meta.icon;
                return (
                  <StaggerItem key={v.id}>
                  <TiltCard max={8} className="rounded-card">
                  <article className="card group flex h-full flex-col p-0 shadow-depth1 hover:shadow-depth3">
                    <div className="flex flex-1 flex-col p-5">
                    <span className="grid h-12 w-12 place-items-center rounded-full bg-elevated text-ink transition-transform duration-300 group-hover:-translate-y-0.5"><Icon className="h-6 w-6" strokeWidth={1.75} aria-hidden /></span>
                    <h2 className="mt-3 text-base font-bold">{v.name}</h2>
                    <p className="mt-1 flex-1 text-sm leading-relaxed text-ink-muted">{meta.desc || v.description}</p>
                    <p className="mt-2 text-xs font-medium text-ink-muted">Price depends on the service you need</p>
                    <div className="mt-4">
                      {user ? <button type="button" className="btn-primary btn-sm w-full" onClick={() => setChosen(v)}>Request service</button>
                        : <Link className="btn-outline btn-sm w-full" to="/login" state={{ from: `/services?service=${v.id}` }}>Sign in to request</Link>}
                    </div>
                    </div>
                  </article>
                  </TiltCard>
                  </StaggerItem>
                );
              })}
            </Stagger>
            <section className="mt-8 grid gap-3 md:grid-cols-3">
              {[["1. Send your request", "Choose a service and tell us what you need. We confirm the price with you."], ["2. Upload documents", "Add clear photos or PDFs on your request page if we ask for them."], ["3. We do the work", "We keep you updated by phone until it is done."]].map(([t, d], i) => (
                <Reveal key={t} delay={i * 0.1} className="h-full"><div className="card-flat h-full shadow-depth1"><p className="font-bold">{t}</p><p className="mt-1 text-sm text-ink-muted">{d}</p></div></Reveal>
              ))}
            </section>
          </>
        ); }}
      </Query>
      {active && user && <RequestFlow service={active} onClose={close} />}
    </>
  );
}

function Check({ title, url, codeLabel, icon: Icon, hint, render }) {
  const look = useAction((v) => api.post(url, v));
  return (
    <div className="card-flat h-full shadow-depth1 transition hover:shadow-depth2">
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
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const all = q.data ?? [];
  const rows = all.filter((r) => (!status || r.status === status)
    && (!search.trim() || `${r.subject} ${r.customer ?? ""} ${r.customerEmail ?? ""}`.toLowerCase().includes(search.trim().toLowerCase())));
  return (
    <>
      <PageHeader eyebrow="Customer care" title="Support tickets" subtitle="Read, reply and resolve customer conversations." />
      <div className="mb-3 flex flex-wrap gap-2">
        <div className="relative min-w-52 flex-1 max-w-xs">
          <AlertCircle className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
          <input className="input pl-9" aria-label="Search support tickets" placeholder="Search subject or customer" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <select className="input w-44" aria-label="Filter ticket status" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All statuses</option>
          {["OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED"].map((s) => <option key={s} value={s}>{s === "IN_PROGRESS" ? "In progress" : s[0] + s.slice(1).toLowerCase()}</option>)}
        </select>
        <span className="self-center text-xs text-ink-muted">{rows.length} ticket{rows.length === 1 ? "" : "s"}</span>
      </div>
      <Query q={q} skeleton={<Loading label="Loading tickets" />}>
        {(list) => rows.length === 0 ? <Empty message={list.length === 0 ? "No support tickets yet." : "No tickets match this filter."} /> : (
          <Table rows={rows} empty="No support tickets yet." columns={[
            { key: "subject", label: "Subject", render: (r) => <button type="button" className="text-left font-semibold text-brand hover:underline" onClick={() => setOpen(r.id)}>{r.subject}</button> },
            { key: "customer", label: "Customer", render: (r) => <span className="text-xs">{r.customer ?? "—"}</span> },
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

      <Stagger className="grid gap-4 md:grid-cols-2">
        <StaggerItem className="h-full"><Check title="Repair progress" url="/public/repair-status" codeLabel="Repair reference" icon={Wrench} hint="Enter the reference on your repair receipt."
          render={(d) => <><b>{d.device}</b>: {d.status?.replace(/_/g, " ").toLowerCase()}, repair cost {money(d.cost)}.</>} /></StaggerItem>
        <StaggerItem className="h-full"><Check title="Warranty check" url="/public/warranty-status" codeLabel="Serial number" icon={ShieldCheck} hint="Find the serial number on the product box or receipt."
          render={(d) => <><b>{d.name}</b>: {d.active ? "under warranty until" : "warranty ended"} {d.endsOn}.</>} /></StaggerItem>
      </Stagger>

      <section className="mt-8">
        <h2 className="h2">Talk to support</h2>
        {user ? (
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
            <Reveal className="card-flat shadow-depth1">
              <h3 className="mb-1 flex items-center gap-2 font-bold"><MessageSquare className="h-4 w-4 text-brand" />Open a ticket</h3>
              <p className="mb-3 text-xs text-ink-muted">Tell us what happened. We reply during working hours.</p>
              <Form key={create.submittedAt} action={create} submitLabel="Send ticket" onSubmit={(v) => create.mutate(v)} fields={[
                { name: "subject", label: "Subject", required: true, wide: true },
                { name: "body", label: "How can we help?", type: "textarea", required: true, wide: true },
              ]} />
            </Reveal>
            <div>
              <h3 className="mb-2 font-bold">My tickets</h3>
              <Tickets />
            </div>
          </div>
        ) : (
          <div className="card-flat text-sm">Please <Link className="link" to="/login">sign in</Link> to open a support ticket. You can still check repair and warranty status above.</div>
        )}
      </section>

      <Stagger className="mt-10 grid gap-4 md:grid-cols-3">
        <StaggerItem className="h-full">
        <article id="delivery" className="card-flat h-full scroll-mt-36 text-sm shadow-depth1">
          <h2 className="mb-2 flex items-center gap-2 text-base font-bold"><CheckCircle2 className="h-5 w-5 text-brand" />Delivery information</h2>
          <p className="text-ink-muted">We deliver to districts across Rwanda. Fees and delivery times depend on your zone and are shown at checkout before you pay. For deliveries you receive a code: give it to the rider only after you receive your goods.</p>
        </article>
        </StaggerItem>
        <StaggerItem className="h-full">
        <article id="privacy" className="card-flat h-full scroll-mt-36 text-sm shadow-depth1">
          <h2 className="mb-2 flex items-center gap-2 text-base font-bold"><ShieldCheck className="h-5 w-5 text-brand" />Privacy</h2>
          <p className="text-ink-muted">We keep your personal data private and use it only to process orders and requests. You can download your data or ask us to delete your account from the Profile &amp; privacy tab in your account. We never ask for account passwords for Irembo, RRA or other services.</p>
        </article>
        </StaggerItem>
        <StaggerItem className="h-full">
        <article id="terms" className="card-flat h-full scroll-mt-36 text-sm shadow-depth1">
          <h2 className="mb-2 flex items-center gap-2 text-base font-bold"><FileText className="h-5 w-5 text-brand" />Terms of service</h2>
          <p className="text-ink-muted">Prices are shown in RWF. Stock, discounts and totals are confirmed when you place an order. Digital services are an assistance service by BARAKA; official institution fees are separate. BARAKA is not an official government platform.</p>
        </article>
        </StaggerItem>
      </Stagger>
    </>
  );
}

export { Empty, ErrorState };
