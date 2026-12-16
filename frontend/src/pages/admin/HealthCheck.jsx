import { Activity, CheckCircle2, RefreshCw, TriangleAlert, XCircle } from "lucide-react";
import { useApi } from "../../lib/api";
import { when } from "../../lib/format";
import { useAuth } from "../../lib/auth";
import { cn } from "../../lib/cn";
import { Badge, ErrorState, Loading, PageHeader, Query, Table } from "../../components/ui";

const LOOK = {
  WORKING: { tone: "green", icon: CheckCircle2, label: "Working" },
  WARNING: { tone: "amber", icon: TriangleAlert, label: "Warning" },
  DOWN: { tone: "red", icon: XCircle, label: "Down" },
};

function StatusBadge({ status }) {
  const look = LOOK[status] ?? LOOK.WARNING;
  const Icon = look.icon;
  return <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-2xs font-bold uppercase tracking-wide",
    look.tone === "green" && "bg-success/12 text-success", look.tone === "amber" && "bg-warning/15 text-warning", look.tone === "red" && "bg-danger/12 text-danger")}>
    <Icon className="h-3.5 w-3.5" aria-hidden="true" />{look.label}
  </span>;
}

/** SuperAdmin only: live platform health and recent error log entries. */
export function HealthCheck() {
  const { isSuperAdmin } = useAuth();
  const q = useApi("/admin/health-check", null, { refetchOnWindowFocus: false });
  if (!isSuperAdmin) return <ErrorState message="You do not have permission to view this page." />;
  return (
    <>
      <PageHeader eyebrow="Platform" title="Platform health check" subtitle="Live status of the backend, database and main business modules.">
        <button type="button" className="btn-primary btn-sm" onClick={() => q.refetch()} disabled={q.isFetching}>
          <RefreshCw className={cn("h-4 w-4", q.isFetching && "animate-spin")} />Run check
        </button>
      </PageHeader>
      <Query q={q} skeleton={<Loading label="Running health checks" />}>
        {(d) => (
          <>
            <div className="card-flat mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="grid h-10 w-10 place-items-center rounded-control bg-elevated"><Activity className="h-5 w-5 text-ink" /></span>
                <div>
                  <p className="text-sm font-bold">Overall status</p>
                  <p className="text-xs text-ink-muted">Last check: {when(d.checkedAt)}</p>
                </div>
              </div>
              <StatusBadge status={d.overall} />
            </div>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {d.checks.map((c) => (
                <div key={c.key} className="card-flat" data-health={c.key}>
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-bold">{c.label}</p>
                    <StatusBadge status={c.status} />
                  </div>
                  <p className="mt-2 text-sm text-ink-muted">{c.detail}</p>
                  <p className="mt-2 text-2xs text-ink-muted">Checked {when(c.lastCheckedAt)}</p>
                </div>
              ))}
            </div>
            <section className="mt-8">
              <h2 className="h2">Recent errors from the logs</h2>
              <p className="mb-3 text-xs text-ink-muted">The latest error-level log entries kept in memory by the backend.</p>
              <Table rows={d.errors ?? []} empty="No recent errors recorded." rowKey={(r) => `${r.time}-${r.logger}-${r.message}`} columns={[
                { key: "time", label: "When", render: (r) => <span className="whitespace-nowrap text-xs">{when(r.time)}</span> },
                { key: "level", label: "Level", render: (r) => <Badge value={r.level} tone="red" /> },
                { key: "logger", label: "Logger", render: (r) => <span className="text-xs">{String(r.logger).replace(/^rw\.baraka\./, "")}</span> },
                { key: "message", label: "Message", render: (r) => <span className="block max-w-xl break-words text-xs">{r.message}</span> },
              ]} />
            </section>
          </>
        )}
      </Query>
    </>
  );
}
