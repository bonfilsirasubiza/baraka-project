import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { MessageSquarePlus, Search } from "lucide-react";
import { toast } from "sonner";
import { useApi, useAction } from "../../lib/api";
import { serviceApi } from "../../services";
import { money, when, words } from "../../lib/format";
import { useAuth } from "../../lib/auth";
import { Alert, Badge, ConfirmDialog, Loading, Modal, PageHeader, Query, Table } from "../../components/ui";
import { Form } from "../../components/Form";

const NEXT = {
  SUBMITTED: ["UNDER_REVIEW", "COMPLETED", "REJECTED", "CANCELLED"],
  UNDER_REVIEW: ["AWAITING_CUSTOMER", "PROCESSING", "COMPLETED", "REJECTED", "CANCELLED"],
  AWAITING_CUSTOMER: ["UNDER_REVIEW", "PROCESSING", "COMPLETED", "CANCELLED"],
  PROCESSING: ["AWAITING_CUSTOMER", "COMPLETED", "REJECTED"],
};
const ACTIVE = ["SUBMITTED", "UNDER_REVIEW", "AWAITING_CUSTOMER", "PROCESSING"];

/** Staff queue: assign, change status, add notes and close service requests. */
export function RequestQueue() {
  const { can } = useAuth();
  const q = useApi("/service-requests");
  const staff = useApi("/service-requests/assignable-staff", null, { enabled: can("SERVICE_REQUEST_HANDLE"), retry: false });
  const manage = useAction(({ id, body }) => serviceApi.manage(id, body), () => toast.success("Request updated"));
  const note = useAction(({ id, body }) => serviceApi.message(id, body), () => { setNoteFor(null); toast.success("Note added"); });
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [noteFor, setNoteFor] = useState(null);
  const [closing, setClosing] = useState(null);
  const rows = useMemo(() => (q.data ?? []).filter((r) => (!status || r.status === status)
    && (!search.trim() || `${r.reference} ${r.service} ${r.customer ?? ""}`.toLowerCase().includes(search.trim().toLowerCase()))), [q.data, search, status]);
  const staffList = staff.data ?? [];

  return (
    <>
      <PageHeader eyebrow="Service desk" title="Service requests" subtitle="Assign work, update the status, add notes and close requests." />
      <div className="mb-3 flex flex-wrap gap-2">
        <div className="relative min-w-52 flex-1 max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
          <input className="input pl-9" aria-label="Search service requests" placeholder="Search reference, service or customer" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <select className="input w-48" aria-label="Filter request status" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All statuses</option>
          {["SUBMITTED", "UNDER_REVIEW", "AWAITING_CUSTOMER", "PROCESSING", "COMPLETED", "REJECTED", "CANCELLED"].map((s) => <option key={s} value={s}>{words(s)}</option>)}
        </select>
        <span className="self-center text-xs text-ink-muted">{rows.length} request{rows.length === 1 ? "" : "s"}</span>
      </div>
      <Alert action={manage} />
      <Query q={q} skeleton={<Loading label="Loading requests" />}>
        {(list) => (
          <Table rows={rows} empty={list.length === 0 ? "No requests waiting." : "No requests match this filter."} columns={[
            { key: "reference", label: "Reference", render: (r) => <Link className="font-bold text-brand hover:underline" to={`/requests/${r.id}`}>{r.reference}</Link> },
            { key: "service", label: "Service" },
            { key: "customer", label: "Customer", render: (r) => <span className="text-xs">{r.customer ?? "—"}</span> },
            { key: "status", label: "Status", render: (r) => <Badge value={r.status} /> },
            { key: "charge", label: "Charge", render: (r) => money(r.charge) },
            { key: "paid", label: "Paid", render: (r) => <Badge value={r.paid ? "PAID" : "UNPAID"} /> },
            { key: "assignedName", label: "Assigned to", render: (r) => can("SERVICE_REQUEST_HANDLE") ? (
              <select className="input min-w-36 py-1.5 text-xs" aria-label={`Assign ${r.reference}`} value={r.assignedTo ?? ""} disabled={!ACTIVE.includes(r.status) || manage.isPending}
                onChange={(e) => manage.mutate({ id: r.id, body: { assignedTo: Number(e.target.value) } })}>
                <option value="">Unassigned</option>
                {r.assignedTo && !staffList.some((s) => s.id === r.assignedTo) && <option value={r.assignedTo}>{r.assignedName ?? `User ${r.assignedTo}`}</option>}
                {staffList.map((s) => <option key={s.id} value={s.id}>{s.fullName}</option>)}
              </select>
            ) : (r.assignedName ?? "—") },
            { key: "createdAt", label: "Received", render: (r) => <span className="whitespace-nowrap text-xs">{when(r.createdAt)}</span> },
            { key: "actions", label: "Actions", render: (r) => can("SERVICE_REQUEST_HANDLE") ? (
              <div className="flex flex-wrap gap-1">
                {ACTIVE.includes(r.status) && (NEXT[r.status] ?? []).length > 0 && (
                  <select className="input min-w-32 py-1.5 text-xs" aria-label={`Update status for ${r.reference}`} value="" disabled={manage.isPending}
                    onChange={(e) => e.target.value && manage.mutate({ id: r.id, body: { status: e.target.value } })}>
                    <option value="">Change status…</option>
                    {(NEXT[r.status] ?? []).map((s) => <option key={s} value={s}>{s === "COMPLETED" ? "Completed" : words(s)}</option>)}
                  </select>
                )}
                {ACTIVE.includes(r.status) && <button type="button" className="btn-outline btn-sm" disabled={manage.isPending} onClick={() => setClosing(r)}>Close</button>}
                <button type="button" className="btn-outline btn-sm" onClick={() => { note.reset(); setNoteFor(r); }}><MessageSquarePlus className="h-3.5 w-3.5" />Note</button>
                <Link to={`/requests/${r.id}`} className="btn-outline btn-sm">Open</Link>
              </div>
            ) : <Link to={`/requests/${r.id}`} className="btn-outline btn-sm">Open</Link> },
          ]} />
        )}
      </Query>
      {noteFor && (
        <Modal title={`Add note to ${noteFor.reference}`} onClose={() => setNoteFor(null)}>
          <Form action={note} submitLabel="Add note" onSubmit={(v) => note.mutate({ id: noteFor.id, body: v })} fields={[{ name: "body", label: "Internal note or message to the customer", type: "textarea", required: true, wide: true }]} />
        </Modal>
      )}
      <ConfirmDialog open={!!closing} title="Close this service request?" message={closing ? `Mark ${closing.reference} as completed? The customer is notified.` : ""} confirmLabel="Close request" tone="primary" busy={manage.isPending}
        onClose={() => setClosing(null)} onConfirm={() => manage.mutate({ id: closing.id, body: { status: "COMPLETED" } }, { onSuccess: () => setClosing(null) })} />
    </>
  );
}
