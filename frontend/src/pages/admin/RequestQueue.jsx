import { Link } from "react-router-dom";
import { useApi } from "../../lib/api";
import { money, when } from "../../lib/format";
import { Badge, Loading, PageHeader, Query, Table } from "../../components/ui";

export function RequestQueue() {
  const q = useApi("/service-requests");
  return (
    <>
      <PageHeader eyebrow="Service desk" title="Service requests" subtitle="Customer requests waiting for review or in progress." />
      <Query q={q} skeleton={<Loading label="Loading requests" />}>
        {(rows) => (
          <Table rows={rows} empty="No requests waiting." columns={[
            { key: "reference", label: "Reference", render: (r) => <Link className="font-bold text-brand hover:underline" to={`/requests/${r.id}`}>{r.reference}</Link> },
            { key: "service", label: "Service" }, { key: "status", label: "Status", render: (r) => <Badge value={r.status} /> },
            { key: "charge", label: "Charge", render: (r) => money(r.charge) }, { key: "paid", label: "Paid", render: (r) => <Badge value={r.paid ? "PAID" : "UNPAID"} /> },
            { key: "createdAt", label: "Received", render: (r) => when(r.createdAt) },
            { key: "actions", label: "", render: (r) => <Link to={`/requests/${r.id}`} className="btn-outline btn-sm">Open</Link> },
          ]} />
        )}
      </Query>
    </>
  );
}
