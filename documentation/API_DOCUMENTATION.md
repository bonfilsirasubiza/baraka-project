# API

Base path `/api/v1`. JSON envelope `{ "success": bool, "data": ..., "message": "..." }`. Authenticate with `Authorization: Bearer <accessToken>`. Interactive docs (springdoc) at `/swagger-ui.html` when `API_DOCS_ENABLED=true` (keep off in production). **Never exercised against a running server** (see TEST_REPORT.md).

| Area | Endpoints |
|---|---|
| Auth | POST auth/register, login, refresh, logout, verify-email, forgot-password, reset-password |
| Public | GET public/store; POST public/ads/{id}/events, public/newsletter, public/newsletter/unsubscribe, public/repair-status, public/warranty-status; GET public/images/{name} |
| Catalog | GET products (q, category, brand, minPrice, maxPrice, condition, inStock, minRating, sort, page, size), GET products/{id}, POST products/{id}/reviews, GET/PUT/DELETE wishlist |
| Orders | POST orders/checkout (Idempotency-Key header), GET orders, GET orders/{id}, POST orders/{id}/cancel, return-request, GET orders/{id}/invoice.pdf |
| Payments | POST payments, POST payments/{ref}/sandbox-result (sandbox mode only), POST payments/webhooks/{provider} (HMAC X-Signature), POST admin/payments, GET admin/refunds, POST admin/refunds/{id}/decision |
| Staff orders | GET admin/orders, POST admin/orders/{id}/confirm, status, return; POST admin/pos |
| Inventory | GET admin/inventory; POST admin/inventory/stock-in, stock-out, reconcile, transfers, transfers/{id}/decision, purchases/{id}/receive |
| Managed resources | GET/POST admin/resources/{name}, PUT/DELETE admin/resources/{name}/{id} for products, categories, brands, warehouses, suppliers, purchases, delivery-zones, promotions, advertisements, digital-services, content, warranties, repairs, expenses; POST admin/images |
| Delivery | GET admin/deliveries, POST admin/deliveries/{id}/assign, GET delivery/jobs, POST delivery/jobs/{id}/action |
| Services | /service-requests (create, list, get, messages, documents, manage), /tickets |
| Account | GET/PUT account, GET account/notifications, POST account/notifications/read, GET account/export, POST account/delete |
| Admin | admin/users, admin/roles, admin/settings, admin/audit-logs, POST admin/expenses/{id}/decision, GET admin/dashboard, GET admin/reports, GET admin/reports/{name}?from&to&format=json|csv|xlsx|pdf |

Errors: 400 validation or rule violation, 401 not signed in, 403 forbidden, 404 not found (also used to hide other customers' records), 409 conflict (for example not enough stock, invalid status change), 429 rate limited.
