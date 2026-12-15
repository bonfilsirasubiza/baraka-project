import { NavLink, Route, Routes } from "react-router-dom";
import { useAuth } from "../../lib/auth";
import { ErrorState } from "../../components/ui";
import { Tickets } from "../Services";
import { RequestQueue } from "./RequestQueue";
import ResourcePage from "./ResourcePage";
import { RESOURCES } from "./resources";
import { Deliveries, Inventory, Orders, Pos } from "./Operations";
import { AuditLog, Dashboard, Refunds, Reports, Settings, Users } from "./Management";

const PAGES = [
  ["", "Dashboard", null, Dashboard],
  ["orders", "Orders", ["ORDER_MANAGE"], Orders],
  ["pos", "Counter sale", ["ORDER_MANAGE", "PAYMENT_RECORD"], Pos],
  ["inventory", "Inventory", ["STOCK_IN", "STOCK_OUT", "PRODUCT_READ"], Inventory],
  ["deliveries", "Deliveries", ["DELIVERY_ASSIGN"], Deliveries],
  ["requests", "Service requests", ["SERVICE_REQUEST_HANDLE"], RequestQueue],
  ["tickets", "Support tickets", ["SUPPORT_HANDLE"], Tickets],
  ["refunds", "Refunds", ["REFUND_APPROVE", "FINANCE_READ"], Refunds],
  ["reports", "Reports", ["REPORT_EXPORT", "FINANCE_READ"], Reports],
  ["users", "Users and roles", ["USER_MANAGE"], Users],
  ["settings", "Settings", ["SYSTEM_SETTINGS_MANAGE"], Settings],
  ["audit", "Audit log", ["AUDIT_LOG_READ"], AuditLog],
];

export default function AdminLayout() {
  const { can } = useAuth();
  // The counter sale needs both permissions; other pages need any one of theirs.
  const allowed = (path, perms) => !perms || (path === "pos" ? perms.every(can) : perms.some(can));
  const link = ({ isActive }) => `whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-semibold ${isActive ? "bg-navy text-white" : "text-slate-600 hover:bg-white"}`;
  return (
    <div className="gap-5 md:grid md:grid-cols-[12rem_minmax(0,1fr)]">
      <nav aria-label="Staff navigation" className="mb-3 flex gap-1 overflow-x-auto md:flex-col">
        {PAGES.filter(([p, , perms]) => allowed(p, perms)).map(([path, label]) => <NavLink key={path} end={!path} to={`/admin/${path}`} className={link}>{label}</NavLink>)}
        <span className="mt-2 hidden px-3 text-xs font-bold uppercase text-slate-400 md:block">Manage</span>
        {Object.entries(RESOURCES).filter(([, r]) => can(r.permission)).map(([k, r]) => <NavLink key={k} to={`/admin/manage/${k}`} className={link}>{r.title}</NavLink>)}
      </nav>
      <div className="min-w-0">
        <Routes>
          {PAGES.map(([path, , perms, Page]) => <Route key={path} path={path || "/"} element={allowed(path, perms) ? <Page /> : <ErrorState message="You do not have permission to view this page." />} />)}
          <Route path="manage/:name" element={<ResourcePage />} />
          <Route path="*" element={<ErrorState message="Page not found." />} />
        </Routes>
      </div>
    </div>
  );
}
