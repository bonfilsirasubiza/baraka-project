# Progress (honest status, 2026-12-15)

Legend: **Verified** = I ran it and saw it succeed. **Written, not run** = code exists but could not be executed here. **Not built** = absent.

| Module | Status | Evidence / reason |
|---|---|---|
| Database schema (52 tables, constraints) | Verified | Applied to real PostgreSQL 16 in tests |
| Stock ledger, reservations, no overselling | Verified | 25 concurrent buyers vs 5 units test |
| Pricing, promotions, VAT, checkout idempotency | Verified | database tests |
| Order state machine, cancel/return/refund | Verified | database tests |
| Payment settlement, webhook idempotency, amount check | Verified (database function) | Webhook HMAC endpoint in Java: written, not run |
| Delivery workflow with OTP | Verified (database function) | Java endpoints: written, not run |
| Purchase receiving, transfer second-person approval | Verified (database) | |
| Finance summary | Verified for consistency tests | Formulas in DATABASE.md; needs accountant review |
| Backend API (auth, catalog, orders, payments, inventory, delivery, services, support, reports, admin) | **Written, not run** | Maven Central blocked; never compiled. Syntax-checked, and all 207 static SQL statements validated against the real schema |
| Backend integration test | **Written, not run** | Needs Maven and Docker |
| React storefront, checkout, account, order tracking | Verified (build, lint, unit tests, browser check with sample API data) | Not tested against the real backend |
| Digital services center and compliance notice | Verified in browser (sample data) | Server side not run |
| Staff area: dashboard, orders, POS, inventory, deliveries, 14 managed modules, refunds, reports and exports, users and roles, settings, audit | Verified in browser (sample data), 43 screens at desktop and phone width, no crashes or horizontal overflow | Server side not run |
| Delivery agent screen | Verified in browser (sample data) | |
| Docker Compose, Dockerfiles, Nginx | **Written, not run** | No Docker daemon here |
| CI workflow | Written, not run | |
| Backup/restore scripts | Written, not run | |
| Documentation | Done | |

## Not built (and why)
- Live MTN MoMo, Airtel Money, card payments: need provider accounts and credentials. A gateway interface and sandbox exist.
- SMS and maps/GPS: no provider chosen or available.
- TOTP two-factor.
- Kinyarwanda and French translations: i18n structure only; English text.
- Product variants, loyalty program, quotations, warehouse bin locations, carts stored on server (cart is in the browser), recommendation engine, ad conversion/ROAS tracking.
- MinIO/S3: local volume storage used.
- Demo staff accounts, customers, orders, campaigns: deliberately not seeded.
- Sandbox payment page is a developer aid, not a provider integration.
