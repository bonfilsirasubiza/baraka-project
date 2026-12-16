import { api, download, http } from "../lib/api";

/** API modules grouped by domain. Every call maps to a real Spring Boot endpoint. */
export const catalogApi = {
  store: () => api.get("/public/store"),
  products: (params) => api.get("/products", params),
  product: (id) => api.get(`/products/${id}`),
  review: (id, body) => api.post(`/products/${id}/reviews`, body),
  wishlist: () => api.get("/wishlist"),
  addWish: (id) => api.put(`/wishlist/${id}`),
  removeWish: (id) => api.del(`/wishlist/${id}`),
  newsletter: (body) => api.post("/public/newsletter", body),
  adEvent: (id, type) => api.post(`/public/ads/${id}/events`, { type }),
};

export const orderApi = {
  checkout: (body, idempotencyKey) => api.post("/orders/checkout", body, { headers: { "Idempotency-Key": idempotencyKey } }),
  mine: () => api.get("/orders"),
  detail: (id) => api.get(`/orders/${id}`),
  cancel: (id) => api.post(`/orders/${id}/cancel`),
  returnRequest: (id) => api.post(`/orders/${id}/return-request`),
  invoice: (id, name) => download(`/orders/${id}/invoice.pdf`, name),
};

export const paymentApi = {
  start: (orderId) => api.post("/payments", { orderId: Number(orderId) }),
  sandbox: (reference, success) => api.post(`/payments/${reference}/sandbox-result`, { success }),
};

export const accountApi = {
  profile: () => api.get("/account"),
  save: (body) => api.put("/account", body),
  notifications: () => api.get("/account/notifications"),
  markRead: () => api.post("/account/notifications/read"),
  exportData: () => api.get("/account/export"),
  deleteAccount: (body) => api.post("/account/delete", body),
};

export const serviceApi = {
  create: (body) => api.post("/service-requests", body),
  mine: () => api.get("/service-requests"),
  detail: (id) => api.get(`/service-requests/${id}`),
  message: (id, body) => api.post(`/service-requests/${id}/messages`, body),
  upload: (id, file) => {
    const form = new FormData();
    form.append("file", file);
    return api.post(`/service-requests/${id}/documents`, form);
  },
  manage: (id, body) => api.put(`/service-requests/${id}`, body),
  documentUrl: (id, docId) => `/api/v1/service-requests/${id}/documents/${docId}`,
  tickets: () => api.get("/tickets"),
  ticket: (id) => api.get(`/tickets/${id}`),
  createTicket: (body) => api.post("/tickets", body),
  replyTicket: (id, body) => api.post(`/tickets/${id}/messages`, body),
  updateTicket: (id, body) => api.put(`/tickets/${id}`, body),
  repairStatus: (body) => api.post("/public/repair-status", body),
  warrantyStatus: (body) => api.post("/public/warranty-status", body),
};

export const deliveryApi = {
  jobs: () => api.get("/delivery/jobs"),
  action: (id, body) => api.post(`/delivery/jobs/${id}/action`, body),
  adminList: () => api.get("/admin/deliveries"),
  assign: (id, agentId) => api.post(`/admin/deliveries/${id}/assign`, { agentId }),
};

export const adminApi = {
  dashboard: () => api.get("/admin/dashboard"),
  orders: (params) => api.get("/admin/orders", params),
  pos: (body, idempotencyKey) => api.post("/admin/pos", body, { headers: { "Idempotency-Key": idempotencyKey } }),
  inventory: (params) => api.get("/admin/inventory", params),
  stockIn: (body) => api.post("/admin/inventory/stock-in", body),
  stockOut: (body) => api.post("/admin/inventory/stock-out", body),
  transfer: (body) => api.post("/admin/inventory/transfers", body),
  decideTransfer: (id, approve) => api.post(`/admin/inventory/transfers/${id}/decision`, { approve }),
  reconcile: (body) => api.post("/admin/inventory/reconcile", body),
  receivePurchase: (id, quantity) => api.post(`/admin/inventory/purchases/${id}/receive`, { quantity }),
  payments: (body) => api.post("/admin/payments", body),
  refunds: () => api.get("/admin/refunds"),
  decideRefund: (id, approve) => api.post(`/admin/refunds/${id}/decision`, { approve }),
  reports: () => api.get("/admin/reports"),
  report: (name, params) => api.get(`/admin/reports/${name}`, params),
  exportReport: (name, format, params) => download(`/admin/reports/${name}`, `${name}.${format}`, { ...params, format }),
  users: (params) => api.get("/admin/users", params),
  roles: () => api.get("/admin/roles"),
  createUser: (body) => api.post("/admin/users", body),
  setUserStatus: (id, status) => api.put(`/admin/users/${id}/status`, { status }),
  setUserRoles: (id, body) => api.put(`/admin/users/${id}/roles`, body),
  createRole: (body) => api.post("/admin/roles", body),
  setRolePermissions: (id, body) => api.put(`/admin/roles/${id}/permissions`, body),
  settings: () => api.get("/admin/settings"),
  saveSettings: (body) => api.put("/admin/settings", body),
  auditLogs: (params) => api.get("/admin/audit-logs", params),
  updateUser: (id, body) => api.put(`/admin/users/${id}`, body),
  resetUserPassword: (id, body) => api.post(`/admin/users/${id}/reset-password`, body),
  deleteRole: (id) => api.del(`/admin/roles/${id}`),
  healthCheck: () => api.get("/admin/health-check"),
  inventoryExportUrl: "/admin/inventory/export.csv",
  expensesDecision: (id, approve) => api.post(`/admin/expenses/${id}/decision`, { approve }),
  uploadImage: (form) => api.post("/admin/images", form),
  resourceList: (name, params) => api.get(`/admin/resources/${name}`, params),
  resourceCreate: (name, body) => api.post(`/admin/resources/${name}`, body),
  resourceUpdate: (name, id, body) => api.put(`/admin/resources/${name}/${id}`, body),
  resourceDelete: (name, id) => api.del(`/admin/resources/${name}/${id}`),
};

export const authApi = {
  login: (body) => api.post("/auth/login", body),
  register: (body) => api.post("/auth/register", body),
  logout: () => api.post("/auth/logout"),
  forgot: (body) => api.post("/auth/forgot-password", body),
  reset: (body) => api.post("/auth/reset-password", body),
  verify: (body) => api.post("/auth/verify-email", body),
};

export { http };
