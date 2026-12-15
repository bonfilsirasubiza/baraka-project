import { useState } from "react";
import { Phone } from "lucide-react";
import { api, useApi, useAction } from "../lib/api";
import { money } from "../lib/format";
import { Alert, Badge, Empty, Query } from "../components/ui";

const ACTIONS = { ASSIGNED: ["ACCEPT", "REJECT"], ACCEPTED: ["COLLECT"], COLLECTED: ["START"], IN_TRANSIT: ["DELIVER", "FAIL"], FAILED: ["START"] };

function Job({ job }) {
  const [note, setNote] = useState("");
  const [otp, setOtp] = useState("");
  const act = useAction((action) => api.post(`/delivery/jobs/${job.id}/action`, { action, note: note || null, otp: otp || null }));
  return (
    <article className="card space-y-2 text-sm">
      <div className="flex justify-between"><b>{job.number}</b><Badge value={job.status} /></div>
      {job.contactName && <p>{job.contactName}<br />{job.address}<br /><a className="inline-flex items-center gap-1 text-brand" href={`tel:${job.contactPhone}`}><Phone className="h-4 w-4" />{job.contactPhone}</a></p>}
      {job.cashToCollect != null && <p className="font-bold text-promo">Collect {money(job.cashToCollect)} in cash</p>}
      <p className="text-xs text-slate-500">Attempts: {job.attempts}</p>
      {job.status === "IN_TRANSIT" && <>
        <input className="input" aria-label="Customer delivery code" placeholder="Customer's 6-digit code" inputMode="numeric" value={otp} onChange={(e) => setOtp(e.target.value)} />
        <input className="input" aria-label="Note" placeholder="Note (required if failed)" value={note} onChange={(e) => setNote(e.target.value)} />
      </>}
      <div className="flex gap-2">{(ACTIONS[job.status] ?? []).map((a) => <button key={a} disabled={act.isPending} className={["REJECT", "FAIL"].includes(a) ? "btn-danger btn-sm" : "btn-primary btn-sm"} onClick={() => act.mutate(a)}>{a.charAt(0) + a.slice(1).toLowerCase()}</button>)}</div>
      <Alert action={act} />
    </article>
  );
}

export default function Delivery() {
  const q = useApi("/delivery/jobs", null, { refetchInterval: 30000 });
  return (
    <><h1 className="h1 mb-3">My deliveries</h1>
      <Query q={q}>{(jobs) => jobs.length === 0 ? <Empty message="No deliveries assigned to you." /> : <div className="grid gap-3 md:grid-cols-3">{jobs.map((j) => <Job key={j.id} job={j} />)}</div>}</Query></>
  );
}
