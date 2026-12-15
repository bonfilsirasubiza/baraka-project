import { Link } from "react-router-dom";
import { useApi } from "../../lib/api";
import { money, when } from "../../lib/format";
import { Badge, PageHeader, Query, Table } from "../../components/ui";

export function RequestQueue() {
  const q = useApi("/service-requests");
  return (
    <><PageHeader title="Service requests" />
      <Query q={q}>{(rows) => <Table rows={rows} empty="No requests waiting." columns={[
        { key: "reference", render: (r) => <Link className="font-semibold text-brand" to={`/requests/${r.id}`}>{r.reference}</Link> }, { key: "service" },
        { key: "status", render: (r) => <Badge value={r.status} /> }, { key: "charge", render: (r) => money(r.charge) },
        { key: "paid", render: (r) => <Badge value={r.paid ? "PAID" : "UNPAID"} /> }, { key: "createdAt", label: "Received", render: (r) => when(r.createdAt) }]} />}</Query></>
  );
}
