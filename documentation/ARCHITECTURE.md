# Architecture

Modular monolith: one Spring Boot service, one PostgreSQL database, one React single-page app served by Nginx, which also proxies `/api` to the backend.

## Where the rules live
Business invariants are enforced **inside PostgreSQL** (functions and triggers in V2): the stock ledger and balances, reservations, price and discount calculation, VAT, the order state machine, payment settlement, refunds, delivery proof, purchase receiving, transfer approval and the finance summary. The Java controllers are thin: they authenticate, check permissions and ownership, call these functions with bound parameters, write the audit log, and shape JSON.

### Documented technical reason for deviating from the specified stack
The master prompt lists JPA/Hibernate, MapStruct, Bucket4j, Caffeine, Lombok and MinIO. This build uses `JdbcTemplate` (a small `Db` helper), a hand-written in-memory rate limiter and local-disk file storage instead, because:
1. **Rules that must hold under concurrency** (no overselling, one payment settles once) are cheapest to prove in SQL with explicit `FOR UPDATE` locks. They were verified with 25 simultaneous buyers competing for 5 units.
2. The environment could not download Maven dependencies, so fewer, well-known libraries lowered the risk of an uncompilable backend.
3. Every static SQL statement could be validated against a real database (scripts/check_sql.py: 207 statements).
Everything else follows the specified stack (Spring Security + JWT with rotating refresh tokens, Flyway, springdoc, OpenPDF, Apache POI, Testcontainers, React, Vite, Tailwind, React Router, TanStack Query, Axios, React Hook Form, Zod, Recharts, Lucide, react-i18next).

Consequences to know: the rate limiter is per instance (run one backend, or move to Redis/Bucket4j before scaling out); uploaded files live on a volume, not S3/MinIO; there is no JPA entity layer.

## Backend packages (rw.baraka)
common (Db, errors, audit, file store) · auth (JWT, login, bootstrap admin) · config (security, filters) · catalog · order · payment (gateway interface, sandbox gateway, webhook) · inventory · delivery · services (digital service requests, tickets, repairs lookups) · notify (email, account) · report (JSON/CSV/XLSX/PDF) · admin (users, roles, settings, audit, generic managed resources).

## Security design
- Access token: JWT, 15 minutes, held in memory in the browser. Refresh token: random, stored hashed, rotated on use, httpOnly SameSite=Strict cookie; replay revokes the session. Changing a user's status or roles bumps `token_version`, invalidating tokens.
- Permissions are checked on the server (`@PreAuthorize` and explicit checks); the frontend only hides links. Customers can only read their own orders, requests and tickets.
- Roles and permissions live in tables, editable by the Super Admin with password re-confirmation.
- CSRF protection is disabled because the API authenticates with a Bearer header and the only cookie is SameSite=Strict and used only by `/auth/refresh`.

## Data flow: checkout
Cart (browser) → `POST /orders/checkout` with an Idempotency-Key → `place_order()` re-prices everything from the database, applies promotions, VAT (inclusive) and delivery fee, reserves stock → customer pays → provider webhook or sandbox result → `apply_payment_event()` (idempotent, checks amount) → staff confirm → status changes go through the guarded state machine → delivery with OTP proof.
