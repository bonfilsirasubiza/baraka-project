import { useState } from "react";
import { Link } from "react-router-dom";
import { Banknote, CheckCircle2, Clock, MapPin, Navigation, Phone, RefreshCw, Truck, XCircle } from "lucide-react";
import { useApi, useAction } from "../lib/api";
import { deliveryApi } from "../services";
import { money, when } from "../lib/format";
import { cn } from "../lib/cn";
import { Alert, Badge, Empty, ErrorState, Loading, Tabs } from "../components/ui";

const ACTIONS = {
  ASSIGNED: [["ACCEPT", "Accept delivery"], ["REJECT", "Reject"]],
  ACCEPTED: [["COLLECT", "Collect items"]],
  COLLECTED: [["START", "Start trip"]],
  IN_TRANSIT: [["DELIVER", "Confirm delivery"], ["FAIL", "Report failed delivery"]],
  FAILED: [["START", "Try again"]],
};

function Job({ job, onDone }) {
  const [note, setNote] = useState("");
  const [otp, setOtp] = useState("");
  const [confirmFail, setConfirmFail] = useState(false);
  const [localError, setLocalError] = useState("");
  const act = useAction(
    (action) => deliveryApi.action(job.id, { action, note: note || null, otp: otp || null }),
    () => { setNote(""); setOtp(""); setConfirmFail(false); onDone?.(); },
  );
  const run = (action) => {
    setLocalError("");
    if (action === "FAIL" && !note.trim()) { setLocalError("Please write the reason the delivery failed."); setConfirmFail(false); return; }
    if (action === "DELIVER" && !/^\d{4,8}$/.test(otp.trim())) { setLocalError("Enter the customer's delivery code (numbers only)."); return; }
    act.mutate(action);
  };
  const actions = ACTIONS[job.status] ?? [];
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(job.address ?? "")}`;

  return (
    <article className="card space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div><p className="text-2xs font-semibold uppercase tracking-wide text-ink-muted">Order</p><b className="text-lg">{job.number}</b></div>
        <Badge value={job.status} />
      </div>

      {job.contactName && (
        <div className="rounded-card bg-elevated p-3 text-sm">
          <p className="font-bold">{job.contactName}</p>
          {job.zone && <p className="text-xs text-ink-muted">{job.zone}</p>}
          <p className="mt-1 flex items-start gap-1.5 text-ink-muted"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand" />{job.address || "No address given"}</p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <a href={`tel:${job.contactPhone}`} className="btn-outline h-11"><Phone className="h-4 w-4" />Call customer</a>
            <a href={mapsUrl} target="_blank" rel="noreferrer" className={cn("btn-outline h-11", !job.address && "pointer-events-none opacity-50")}><Navigation className="h-4 w-4" />Open in maps</a>
          </div>
        </div>
      )}

      {job.cashToCollect != null && Number(job.cashToCollect) > 0 && (
        <p className="flex items-center gap-2 rounded-control border border-warning/40 bg-warning/10 px-3 py-2.5 text-sm font-bold"><Banknote className="h-5 w-5 text-warning" />Collect {money(job.cashToCollect)} in cash</p>
      )}
      {job.attempts > 0 && <p className="text-xs text-ink-muted">Attempts so far: {job.attempts}</p>}
      {job.proofNote && <p className="rounded-control bg-elevated px-3 py-2 text-xs text-ink-muted">Previous note: {job.proofNote}</p>}

      {job.status === "IN_TRANSIT" && (
        <div className="space-y-2">
          <div>
            <label htmlFor={`otp-${job.id}`} className="label">Customer delivery code</label>
            <input id={`otp-${job.id}`} className="input h-12 text-center text-lg font-bold tracking-[0.3em]" inputMode="numeric" autoComplete="one-time-code" placeholder="000000" maxLength={8} value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))} />
          </div>
          <div>
            <label htmlFor={`note-${job.id}`} className="label">Note {confirmFail ? "(required for failed delivery)" : "(optional)"}</label>
            <textarea id={`note-${job.id}`} rows={2} className="input" placeholder={confirmFail ? "Why could you not deliver?" : "e.g. Gate is blue, call on arrival"} value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
        </div>
      )}

      {(localError || act.isError) && <p role="alert" className="rounded-control bg-danger/10 px-3 py-2 text-sm text-danger">{localError || act.error?.response?.data?.message || "Action failed. Check your connection and try again."}</p>}
      <Alert action={act} />

      {confirmFail ? (
        <div className="rounded-card border border-danger/30 bg-danger/5 p-3">
          <p className="text-sm font-semibold">Report that this delivery failed?</p>
          <p className="mt-1 text-xs text-ink-muted">The customer and office are notified. Your note is saved as proof.</p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button type="button" className="btn-outline h-11" onClick={() => setConfirmFail(false)}>Go back</button>
            <button type="button" className="btn-danger h-11" disabled={act.isPending} onClick={() => run("FAIL")}>Yes, report failed</button>
          </div>
        </div>
      ) : (
        <div className={cn("grid gap-2", actions.length > 1 ? "grid-cols-2" : "grid-cols-1")}>
          {actions.map(([a, label]) => (
            <button key={a} type="button" disabled={act.isPending}
              className={cn("h-12 text-base", ["REJECT", "FAIL"].includes(a) ? "btn-danger" : "btn-primary", actions.length === 1 && "col-span-2")}
              onClick={() => { if (a === "FAIL") { if (!note.trim()) { setLocalError("Please write the reason the delivery failed first."); return; } setLocalError(""); setConfirmFail(true); } else if (a === "DELIVER") { if (!/^\d{4,8}$/.test(otp.trim())) { setLocalError("Enter the customer's delivery code (numbers only)."); return; } setLocalError(""); run(a); } else run(a); }}>
              {["REJECT", "FAIL"].includes(a) ? <XCircle className="h-5 w-5" /> : <CheckCircle2 className="h-5 w-5" />}{label}
            </button>
          ))}
        </div>
      )}
    </article>
  );
}

export default function Delivery() {
  const q = useApi("/delivery/jobs", null, { refetchInterval: 30000 });
  const [tab, setTab] = useState("active");
  const jobs = q.data ?? [];
  const active = jobs.filter((j) => !["DELIVERED", "CANCELLED", "FAILED"].includes(j.status));
  const history = jobs.filter((j) => ["DELIVERED", "CANCELLED", "FAILED"].includes(j.status));
  const shown = tab === "active" ? active : tab === "history" ? history : jobs;

  if (q.isError) return <ErrorState message="Could not load your deliveries." retry={q.refetch} />;

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-2xs font-bold uppercase tracking-wider text-brand">Delivery dashboard</p>
          <h1 className="h1">My deliveries</h1>
          <p className="mt-1 text-sm text-ink-muted">Your assigned orders. Tap large buttons as you work.</p>
        </div>
        <button type="button" className="btn-outline btn-sm" onClick={() => q.refetch()} disabled={q.isFetching}><RefreshCw className={cn("h-4 w-4", q.isFetching && "animate-spin")} />Refresh</button>
      </div>

      <Tabs className="mb-4" value={tab} onChange={setTab} tabs={[
        { value: "active", label: `Active (${active.length})`, icon: Truck },
        { value: "history", label: `History (${history.length})`, icon: Clock },
        { value: "all", label: `All (${jobs.length})`, icon: MapPin },
      ]} />

      {q.isPending ? <Loading label="Loading deliveries" /> : shown.length === 0 ? (
        <Empty icon={Truck} message={tab === "active" ? "No active deliveries assigned to you." : tab === "history" ? "No delivery history yet." : "No deliveries assigned to you."} />
      ) : (
        <div className="space-y-3">{shown.map((j) => <Job key={j.id} job={j} />)}</div>
      )}

      <p className="mt-6 text-center text-xs text-ink-muted">Need help with a delivery? <Link to="/support" className="link">Contact support</Link>.</p>
      <p className="mt-1 text-center text-2xs text-ink-muted">Last updated {when(q.dataUpdatedAt)} · refreshes every 30 seconds</p>
    </div>
  );
}
