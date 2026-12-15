import { useEffect, useState } from "react";
import { Link, NavLink, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { BarChart3, Bell, Boxes, ClipboardList, CreditCard, FileSearch, FileText, LayoutDashboard, LogOut, Megaphone, Menu, Package, PanelLeftClose, PanelLeftOpen, PlusCircle, Receipt, RefreshCw, Search, Settings, ShieldCheck, ShoppingBag, Star, Store, Ticket, Truck, Users, Warehouse, X } from "lucide-react";
import { useAuth } from "../../lib/auth";
import { cn } from "../../lib/cn";
import { Avatar, Dropdown, ErrorState } from "../../components/ui";
import { Logo, ThemeToggle } from "../../components/Layout";
import { Tickets } from "../Services";
import { RequestQueue } from "./RequestQueue";
import ResourcePage from "./ResourcePage";
import { RESOURCES } from "./resources";
import { Deliveries, Inventory, Orders, Pos } from "./Operations";
import { AuditLog, Dashboard, Refunds, Reports, Settings as SettingsPage, Users as UsersPage } from "./Management";

const NAV_GROUPS = [
  { label: "Overview", items: [["", "Dashboard", null, LayoutDashboard]] },
  {
    label: "Sales",
    items: [
      ["orders", "Orders", ["ORDER_MANAGE"], ShoppingBag],
      ["pos", "Counter sale", ["ORDER_MANAGE", "PAYMENT_RECORD"], Store],
      ["deliveries", "Deliveries", ["DELIVERY_ASSIGN"], Truck],
      ["refunds", "Refunds", ["REFUND_APPROVE", "FINANCE_READ"], RefreshCw],
    ],
  },
  {
    label: "Operations",
    items: [
      ["inventory", "Inventory", ["STOCK_IN", "STOCK_OUT", "PRODUCT_READ"], Warehouse],
      ["requests", "Service requests", ["SERVICE_REQUEST_HANDLE"], ClipboardList],
      ["tickets", "Support tickets", ["SUPPORT_HANDLE"], Ticket],
    ],
  },
  {
    label: "Administration",
    items: [
      ["reports", "Reports", ["REPORT_EXPORT", "FINANCE_READ"], BarChart3],
      ["users", "Users and roles", ["USER_MANAGE"], Users],
      ["settings", "Settings", ["SYSTEM_SETTINGS_MANAGE"], Settings],
      ["audit", "Audit log", ["AUDIT_LOG_READ"], FileSearch],
    ],
  },
];

const RESOURCE_GROUPS = [
  ["Catalog", ["products", "categories", "brands", "digital-services"]],
  ["Marketing", ["promotions", "advertisements", "content"]],
  ["Stock & buying", ["purchases", "suppliers", "warehouses", "delivery-zones"]],
  ["Finance", ["expenses"]],
  ["Service desk", ["repairs", "warranties"]],
];

const RESOURCE_ICON = { products: Package, categories: Boxes, brands: Star, "digital-services": FileText, promotions: Megaphone, advertisements: Megaphone, content: FileText, purchases: Receipt, suppliers: Users, warehouses: Warehouse, "delivery-zones": Truck, expenses: CreditCard, repairs: Ticket, warranties: ShieldCheck };

const ROUTE_COMPONENTS = { "": Dashboard, orders: Orders, pos: Pos, inventory: Inventory, deliveries: Deliveries, requests: RequestQueue, tickets: Tickets, refunds: Refunds, reports: Reports, users: UsersPage, settings: SettingsPage, audit: AuditLog };
const PAGES = NAV_GROUPS.flatMap((g) => g.items).map(([path, , perms]) => [path, perms, ROUTE_COMPONENTS[path]]);

function useAllowed() {
  const { can } = useAuth();
  return (path, perms) => !perms || (path === "pos" ? perms.every(can) : perms.some(can));
}

function SidebarContent({ collapsed, onNavigate }) {
  const { can, isSuperAdmin } = useAuth();
  const allowed = useAllowed();
  const link = ({ isActive }) => cn("group flex items-center gap-2.5 rounded-control px-3 py-2 text-sm font-semibold transition", isActive ? "bg-elevated text-ink shadow-[inset_3px_0_0_rgb(var(--c-text))]" : "text-ink-muted hover:bg-elevated hover:text-ink", collapsed && "justify-center px-2");
  return (
    <div className="flex h-full flex-col overflow-y-auto p-3">
      {NAV_GROUPS.map((group) => {
        const items = group.items.filter(([p, , perms]) => allowed(p, perms));
        if (!items.length) return null;
        return (
          <div key={group.label} className="mb-3">
            {!collapsed && <p className="mb-1 px-3 text-2xs font-bold uppercase tracking-wider text-ink-muted">{group.label}</p>}
            <div className="space-y-0.5">
              {items.map(([path, label, , Icon]) => (
                <NavLink key={path} end={!path} to={`/admin/${path}`} onClick={onNavigate} className={link} title={collapsed ? label : undefined}>
                  <Icon className="h-[18px] w-[18px] shrink-0" />{!collapsed && <span className="truncate">{label}</span>}
                </NavLink>
              ))}
            </div>
          </div>
        );
      })}

      {!collapsed && <p className="mb-1 mt-2 px-3 text-2xs font-bold uppercase tracking-wider text-ink-muted">Manage records</p>}
      {RESOURCE_GROUPS.map(([group, names]) => {
        const items = names.filter((n) => RESOURCES[n] && can(RESOURCES[n].permission));
        if (!items.length) return null;
        return (
          <div key={group} className="mb-2">
            {!collapsed && <p className="mb-0.5 px-3 text-2xs font-semibold text-ink-muted">{group}</p>}
            <div className="space-y-0.5">
              {items.map((name) => {
                const Icon = RESOURCE_ICON[name] ?? FileText;
                return (
                  <NavLink key={name} to={`/admin/manage/${name}`} onClick={onNavigate} className={link} title={collapsed ? RESOURCES[name].title : undefined}>
                    <Icon className="h-[18px] w-[18px] shrink-0" />{!collapsed && <span className="truncate">{RESOURCES[name].title}</span>}
                  </NavLink>
                );
              })}
            </div>
          </div>
        );
      })}

      <div className="mt-auto pt-4">
        {!collapsed && (
          <div className="rounded-card border border-line bg-elevated p-3 text-xs text-ink-muted">
            <p className="flex items-center gap-1.5 font-bold text-ink"><ShieldCheck className="h-3.5 w-3.5 text-ink-muted" />{isSuperAdmin ? "Super Admin workspace" : "Staff workspace"}</p>
            <p className="mt-1 text-ink-muted">You only see the tools your role allows.</p>
          </div>
        )}
      </div>
    </div>
  );
}

export default function AdminLayout() {
  const { user, can, canAny, isSuperAdmin, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(() => { try { return localStorage.getItem("baraka.admin.collapsed") === "1"; } catch { return false; } });
  const [mobileOpen, setMobileOpen] = useState(false);
  const [globalQ, setGlobalQ] = useState("");
  const allowed = useAllowed();

  useEffect(() => { setMobileOpen(false); }, [location.pathname]);
  const toggleCollapsed = () => setCollapsed((v) => { const next = !v; try { localStorage.setItem("baraka.admin.collapsed", next ? "1" : "0"); } catch { /* ignore */ } return next; });
  const globalSearch = (e) => {
    e.preventDefault();
    const term = globalQ.trim();
    if (!term) return;
    if (can("PRODUCT_READ")) navigate(`/admin/manage/products?q=${encodeURIComponent(term)}`);
    else if (can("ORDER_MANAGE")) navigate(`/admin/orders?q=${encodeURIComponent(term)}`);
    else navigate("/admin");
    setGlobalQ("");
  };

  const roleLabel = isSuperAdmin ? "Super Admin" : (user?.roles?.[0] ? String(user.roles[0]).replace(/_/g, " ").toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()) : "Staff");

  return (
    <div className="min-h-screen bg-surface" data-admin-role={isSuperAdmin ? "super" : "staff"}>
      {isSuperAdmin && <div className="h-1 w-full bg-ink" aria-hidden="true" />}
      <div className="flex min-h-screen">
        {/* Desktop sidebar */}
        <aside className={cn("sticky top-0 hidden h-screen shrink-0 border-r border-line bg-card text-ink transition-[width] duration-200 lg:block", collapsed ? "w-[4.25rem]" : "w-60")}>
          <div className="flex h-full flex-col">
            <div className={cn("flex items-center justify-between gap-2 border-b border-line px-3 py-3", collapsed && "justify-center px-2")}>
              {collapsed ? <Logo compact /> : (
                <div className="flex min-w-0 items-center gap-2">
                  <Logo compact />
                  <span className="min-w-0">
                    <span className="block truncate text-xs font-extrabold tracking-tight text-ink">BARAKA <span className="text-ink-muted">ADMIN</span></span>
                    <span className={cn("mt-0.5 inline-block rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase leading-none", isSuperAdmin ? "bg-ink text-white" : "bg-elevated text-ink-muted")}>{isSuperAdmin ? "Super Admin" : "Staff"}</span>
                  </span>
                </div>
              )}
              <button type="button" className="btn-icon h-8 w-8 text-ink-muted" aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} onClick={toggleCollapsed}>
                {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
              </button>
            </div>
            <SidebarContent collapsed={collapsed} />
          </div>
        </aside>

        {/* Mobile sidebar */}
        {mobileOpen && (
          <div className="fixed inset-0 z-drawer lg:hidden" role="dialog" aria-modal="true" aria-label="Admin navigation">
            <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
            <nav className="absolute left-0 top-0 flex h-full w-72 flex-col border-r border-line bg-card text-ink shadow-e3">
              <div className="flex items-center justify-between border-b border-line px-4 py-3">
                <span className="flex items-center gap-2"><Logo compact /><span className="text-xs font-extrabold">BARAKA <span className="text-ink-muted">ADMIN</span></span><span className={cn("rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase", isSuperAdmin ? "bg-ink text-white" : "bg-elevated text-ink-muted")}>{isSuperAdmin ? "Super" : "Staff"}</span></span>
                <button type="button" className="btn-icon text-ink" aria-label="Close navigation" onClick={() => setMobileOpen(false)}><X className="h-5 w-5" /></button>
              </div>
              <SidebarContent collapsed={false} onNavigate={() => setMobileOpen(false)} />
            </nav>
          </div>
        )}

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-header border-b border-line bg-card/90 backdrop-blur">
            <div className="flex items-center gap-2 px-4 py-2.5 sm:px-6">
              <button type="button" className="btn-icon lg:hidden" aria-label="Open admin navigation" onClick={() => setMobileOpen(true)}><Menu className="h-5 w-5" /></button>
              <form onSubmit={globalSearch} role="search" className="relative hidden max-w-sm flex-1 sm:block">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" aria-hidden="true" />
                <input value={globalQ} onChange={(e) => setGlobalQ(e.target.value)} aria-label="Global search" placeholder="Search products, orders…" className="input h-9 pl-9" />
              </form>
              <div className="ml-auto flex items-center gap-1">
                <Dropdown trigger={({ toggle, open, id }) => (
                  <button type="button" id={id} aria-expanded={open} aria-label="Quick actions" onClick={toggle} className="btn-outline btn-sm hidden sm:inline-flex"><PlusCircle className="h-4 w-4" />Quick action</button>
                )} panelClass="w-56">
                  {can("PRODUCT_CREATE") && <button type="button" className="flex w-full items-center gap-2 rounded-control px-3 py-2 text-left text-sm hover:bg-elevated" onClick={() => navigate("/admin/manage/products?new=1")}><Package className="h-4 w-4 text-ink-muted" />Add product</button>}
                  {canAny(["ORDER_MANAGE", "PAYMENT_RECORD"]) && can("ORDER_MANAGE") && can("PAYMENT_RECORD") && <Link to="/admin/pos" className="flex items-center gap-2 rounded-control px-3 py-2 text-sm hover:bg-elevated"><Store className="h-4 w-4 text-ink-muted" />New counter sale</Link>}
                  {can("STOCK_IN") && <Link to="/admin/inventory" className="flex items-center gap-2 rounded-control px-3 py-2 text-sm hover:bg-elevated"><Warehouse className="h-4 w-4 text-ink-muted" />Receive stock</Link>}
                  {can("SERVICE_REQUEST_HANDLE") && <Link to="/admin/requests" className="flex items-center gap-2 rounded-control px-3 py-2 text-sm hover:bg-elevated"><ClipboardList className="h-4 w-4 text-ink-muted" />Service requests</Link>}
                  {can("REPORT_EXPORT") && <Link to="/admin/reports" className="flex items-center gap-2 rounded-control px-3 py-2 text-sm hover:bg-elevated"><BarChart3 className="h-4 w-4 text-ink-muted" />Export reports</Link>}
                </Dropdown>
                <Link to="/account?tab=notifications" className="btn-icon" aria-label="Notifications"><Bell className="h-[18px] w-[18px]" /></Link>
                <ThemeToggle />
                <Link to="/" className="btn-ghost btn-sm hidden md:inline-flex">View store</Link>
                <Dropdown trigger={({ toggle, open, id }) => (
                  <button type="button" id={id} aria-expanded={open} onClick={toggle} className="flex items-center gap-2 rounded-control p-1 pr-2 hover:bg-elevated" aria-label="Admin account menu">
                    <Avatar name={user?.fullName} size="sm" />
                    <span className="hidden text-left lg:block"><span className="block max-w-28 truncate text-xs font-bold leading-tight">{user?.fullName}</span><span className={cn("block text-2xs font-bold", isSuperAdmin ? "text-brand" : "text-ink-muted")}>{roleLabel}</span></span>
                  </button>
                )} panelClass="w-56">
                  <p className="border-b border-line px-3 py-2 text-xs text-ink-muted">Signed in as <b className="text-ink">{roleLabel}</b></p>
                  <Link to="/account" className="flex items-center gap-2 rounded-control px-3 py-2 text-sm hover:bg-elevated"><Users className="h-4 w-4 text-ink-muted" />My account</Link>
                  <Link to="/" className="flex items-center gap-2 rounded-control px-3 py-2 text-sm hover:bg-elevated"><ShoppingBag className="h-4 w-4 text-ink-muted" />Go to shop</Link>
                  <button type="button" onClick={() => logout().then(() => navigate("/"))} className="flex w-full items-center gap-2 rounded-control px-3 py-2 text-left text-sm text-danger hover:bg-danger/10"><LogOut className="h-4 w-4" />Sign out</button>
                </Dropdown>
              </div>
            </div>
          </header>

          <main className="min-w-0 flex-1 p-4 sm:p-6" id="main">
            <motion.div key={location.pathname} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2, ease: "easeOut" }}>
              <Routes>
                {PAGES.map(([path, perms, Page]) => (
                  <Route key={path} path={path || "/"} element={allowed(path, perms) ? <Page /> : <ErrorState message="You do not have permission to view this page." />} />
                ))}
                <Route path="manage/:name" element={<ResourcePage />} />
                <Route path="*" element={<ErrorState message="Page not found." />} />
              </Routes>
            </motion.div>
          </main>
        </div>
      </div>
    </div>
  );
}

