const rwf = new Intl.NumberFormat("en-RW", { maximumFractionDigits: 0 });
export const money = (v) => `RWF ${rwf.format(Number(v ?? 0))}`;
export const when = (v) => (v ? new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Kigali" }).format(new Date(v)) : "");
const NAMES = { COD: "Cash on delivery", MTN_MOMO: "MTN Mobile Money", POS: "Counter sale", PDF: "PDF" };
export const words = (v) => NAMES[v] ?? String(v ?? "").replace(/_/g, " ").replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase().replace(/^./, (c) => c.toUpperCase());
export const PHONE = /^\+2507[0-9]{8}$/;
