const f = (name, type, extra) => ({ name, type, ...extra });
const req = { required: true };
const active = f("active", "checkbox", { default: true });
const from = (source, label = "name") => ({ type: "select", numeric: true, source, optionLabel: label });
const opts = (...o) => ({ type: "select", options: o });

/** Screen definitions for the generic management pages. `columns` defaults to the first five fields. */
export const RESOURCES = {
  products: { title: "Products", permission: "PRODUCT_READ", create: "PRODUCT_CREATE", update: "PRODUCT_UPDATE", remove: "PRODUCT_DELETE", columns: ["sku", "name", "price", "condition", "published", "active"], fields: [
    f("sku", "text", req), f("name", "text", req), f("barcode"), { name: "categoryId", ...from("categories"), required: true }, { name: "brandId", ...from("brands") }, { name: "supplierId", ...from("suppliers") },
    f("price", "number", req), f("discountPrice", "number"), f("purchaseCost", "number", req), { name: "condition", ...opts("NEW", "USED", "REFURBISHED"), default: "NEW", required: true },
    f("warrantyMonths", "number", { default: 0 }), f("minStock", "number", { default: 3, label: "Low-stock alert level" }), f("imageUrl", "image", { label: "Online image URL" }), f("description", "textarea"), f("specifications", "textarea"),
    f("featured", "checkbox"), f("published", "checkbox"), active] },
  categories: { title: "Categories", permission: "PRODUCT_UPDATE", fields: [f("name", "text", req), f("slug", "text", req), { name: "parentId", ...from("categories") }, f("sortOrder", "number", { default: 0 }), active] },
  brands: { title: "Brands", permission: "PRODUCT_UPDATE", fields: [f("name", "text", req), active] },
  warehouses: { title: "Warehouses", permission: "STOCK_TRANSFER_APPROVE", fields: [f("name", "text", req), f("location"), active] },
  suppliers: { title: "Suppliers", permission: "SUPPLIER_MANAGE", fields: [f("name", "text", req), f("contactPerson"), f("phone"), f("email", "email"), f("address"), active] },
  purchases: { title: "Purchase orders", permission: "SUPPLIER_MANAGE", columns: ["id", "supplierId", "productId", "quantity", "receivedQty", "unitCost", "status"], fields: [
    { name: "supplierId", ...from("suppliers"), required: true }, { name: "warehouseId", ...from("warehouses"), required: true }, { name: "productId", ...from("products"), required: true },
    f("quantity", "number", { ...req, min: 1 }), f("unitCost", "number", req), f("invoiceRef"), f("paidAmount", "number", { default: 0 })] },
  "delivery-zones": { title: "Delivery zones", permission: "DELIVERY_ASSIGN", columns: ["name", "district", "fee", "etaDays", "active"], fields: [
    f("name", "text", req), f("district", "text", req), f("sector"), f("fee", "number", req), f("freeOver", "number"), f("etaDays", "number", { default: 1 }), f("codAllowed", "checkbox", { default: true }), active] },
  promotions: { title: "Promotions and coupons", permission: "PROMOTION_MANAGE", columns: ["name", "code", "kind", "value", "scope", "active"], fields: [
    f("name", "text", req), f("code", "text", { label: "Coupon code (empty = automatic)" }), { name: "kind", ...opts("PERCENT", "FIXED", "BOGO"), required: true }, f("value", "number", req),
    { name: "scope", ...opts("ALL", "PRODUCT", "CATEGORY", "BRAND"), default: "ALL", required: true }, f("targetId", "number", { label: "Product, category or brand ID" }), f("minOrder", "number", { default: 0 }), f("maxDiscount", "number"),
    f("usageLimit", "number"), f("perCustomerLimit", "number"), f("priority", "number", { default: 0 }), f("startsAt", "datetime-local", req), f("endsAt", "datetime-local"), f("firstOrderOnly", "checkbox"), f("stackable", "checkbox"), active] },
  advertisements: { title: "Advertising campaigns", permission: "ADVERTISEMENT_MANAGE", columns: ["name", "placement", "status", "budget", "spend"], fields: [
    f("name", "text", req), f("headline", "text", req), { name: "placement", ...opts("HOME_HERO", "HOME_BANNER", "CATEGORY", "RECOMMENDATION", "PROMO_PAGE"), required: true }, { name: "status", ...opts("DRAFT", "PUBLISHED", "PAUSED"), default: "DRAFT", required: true },
    { name: "productId", ...from("products") }, f("budget", "number", { default: 0 }), f("spend", "number", { default: 0 }), f("priority", "number", { default: 0 }), f("startsAt", "datetime-local", req), f("endsAt", "datetime-local"), f("imageUrl", "image"), f("message", "textarea")] },
  "digital-services": { title: "Platform services", permission: "CONTENT_MANAGE", columns: ["name", "institution", "price", "active"], fields: [f("name", "text", req), f("institution"), f("price", "number", { default: 0, label: "Starting price (RWF)", note: "Leave 0 when there is no fixed price. Staff agree the price on each request." }), f("officialUrl", "url", { label: "Official link" }), f("description", "textarea", req), active] },
  content: { title: "Website content", permission: "CONTENT_MANAGE", columns: ["slot", "title", "sortOrder", "active"], fields: [{ name: "slot", ...opts("HERO", "TESTIMONIAL"), required: true }, f("title", "text", req), f("sortOrder", "number", { default: 0 }), f("body", "textarea"), active] },
  warranties: { title: "Warranties", permission: "SUPPORT_HANDLE", columns: ["serialNumber", "customerPhone", "startsOn", "endsOn"], noDelete: true, fields: [
    { name: "productId", ...from("products"), required: true }, f("serialNumber", "text", req), f("customerPhone", "tel", req), f("startsOn", "date", req), f("endsOn", "date", req), f("orderId", "number")] },
  repairs: { title: "Repair jobs", permission: "SUPPORT_HANDLE", columns: ["reference", "customerName", "device", "status", "cost"], fields: [
    f("customerName", "text", req), f("customerPhone", "tel", req), f("device", "text", req), { name: "status", ...opts("RECEIVED", "INSPECTING", "REPAIRING", "READY", "COLLECTED", "CANCELLED"), default: "RECEIVED", required: true }, f("cost", "number", { default: 0 }), f("technicianId", "number", { label: "Technician user ID" }), f("problem", "textarea", req)] },
  expenses: { title: "Expenses", permission: "EXPENSE_MANAGE", columns: ["spentOn", "category", "amount", "reference", "status"], noDelete: true, fields: [
    { name: "category", ...opts("RENT", "SALARIES", "ELECTRICITY", "INTERNET", "TRANSPORT", "MARKETING", "PACKAGING", "MAINTENANCE", "OTHER"), required: true }, f("amount", "number", { ...req, min: 1 }), f("spentOn", "date", req), f("reference", "text", req)] },
};
