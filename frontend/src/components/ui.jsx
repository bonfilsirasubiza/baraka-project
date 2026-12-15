import { useEffect, useRef } from "react";
import { Inbox, Loader2, TriangleAlert, X } from "lucide-react";
import { errorText } from "../lib/api";
import { words } from "../lib/format";

export const Loading = () => (
  <div role="status" className="flex items-center justify-center gap-2 py-12 text-sm text-slate-500"><Loader2 className="h-5 w-5 animate-spin" /> Loading</div>
);
export const Empty = ({ message = "Nothing here yet." }) => (
  <div className="flex flex-col items-center gap-2 py-10 text-sm text-slate-500"><Inbox className="h-7 w-7" />{message}</div>
);
export const ErrorState = ({ message, retry }) => (
  <div role="alert" className="card mx-auto my-8 flex max-w-md flex-col items-center gap-3 text-center text-sm">
    <TriangleAlert className="h-7 w-7 text-promo" />{message}
    {retry && <button className="btn-ghost" onClick={retry}>Try again</button>}
  </div>
);
/** Renders loading and error states for a query, then calls children with the data. */
export function Query({ q, children }) {
  if (q.isPending) return <Loading />;
  if (q.isError) return <ErrorState message={errorText(q.error)} retry={q.refetch} />;
  return children(q.data);
}

export const Alert = ({ action, success }) => (
  <div aria-live="polite">
    {action.isError && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{errorText(action.error)}</p>}
    {action.isSuccess && (success || action.data?.message) && <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{success || action.data.message}</p>}
  </div>
);

const tones = {
  green: "bg-emerald-100 text-emerald-800", red: "bg-red-100 text-red-800", amber: "bg-amber-100 text-amber-900", blue: "bg-blue-100 text-blue-800", grey: "bg-slate-100 text-slate-700",
};
const toneOf = (s) =>
  /DELIVERED|PAID$|COMPLETED|APPROVED|ACTIVE|RESOLVED|PUBLISHED|CONFIRMED|RECEIVED|READY/.test(s) && !/UNPAID/.test(s) ? "green"
    : /CANCELLED|FAILED|REJECTED|SUSPENDED|DEACTIVATED|UNPAID/.test(s) ? "red"
      : /PENDING|AWAITING|SUBMITTED|OPEN|DRAFT|PAUSED|PARTIAL/.test(s) ? "amber" : "blue";
export const Badge = ({ value, tone }) => <span className={`inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold ${tones[tone || toneOf(String(value))]}`}>{words(value)}</span>;

export function Table({ columns, rows, empty }) {
  if (!rows?.length) return <Empty message={empty} />;
  return (
    <div className="overflow-x-auto rounded-card border border-slate-200 bg-white">
      <table className="w-full text-left text-sm">
        <thead className="bg-slate-50 text-xs uppercase text-slate-500">
          <tr>{columns.map((c) => <th key={c.key} scope="col" className="px-3 py-2 font-semibold">{c.label ?? words(c.key)}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.id ?? i} className="border-t border-slate-100 hover:bg-slate-50/70">
              {columns.map((c) => <td key={c.key} className="px-3 py-2 align-top">{c.render ? c.render(r) : String(r[c.key] ?? "")}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Pager({ data, page, setPage }) {
  const pages = Math.max(1, Math.ceil(data.total / data.size));
  return (
    <div className="mt-3 flex items-center justify-between text-sm text-slate-600">
      <span>{data.total} result{data.total === 1 ? "" : "s"}</span>
      <div className="flex items-center gap-2">
        <button className="btn-ghost btn-sm" disabled={page <= 0} onClick={() => setPage(page - 1)}>Previous</button>
        <span>Page {page + 1} of {pages}</span>
        <button className="btn-ghost btn-sm" disabled={page + 1 >= pages} onClick={() => setPage(page + 1)}>Next</button>
      </div>
    </div>
  );
}

export function Modal({ title, onClose, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const d = ref.current;
    if (d?.showModal && !d.open) d.showModal();
  }, []);
  return (
    <dialog ref={ref} onClose={onClose} aria-label={title} className="w-[min(36rem,95vw)] rounded-card p-0 shadow-lift backdrop:bg-navy/50">
      <div className="flex items-center justify-between border-b px-4 py-3">
        <h2 className="font-bold">{title}</h2>
        <button type="button" className="rounded p-1 hover:bg-slate-100" aria-label="Close" onClick={onClose}><X className="h-5 w-5" /></button>
      </div>
      <div className="max-h-[75vh] overflow-y-auto p-4">{children}</div>
    </dialog>
  );
}

export const PageHeader = ({ title, children }) => (
  <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><h1 className="h1">{title}</h1><div className="flex flex-wrap gap-2">{children}</div></div>
);
