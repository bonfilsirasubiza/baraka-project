# Test report (2026-12-15)

| Suite | Command | Result |
|---|---|---|
| Database business rules | `python database/tests/test_database.py` | 16 of 16 passed on PostgreSQL 16 |
| SQL validation | `python scripts/check_sql.py` | 207 of 207 statements valid against the migrated schema; managed-resource column lists valid |
| Frontend unit tests | `npm test` (Vitest) | 7 of 7 passed (money format, phone rule, cart limits, form validation, shared components) |
| Frontend lint | `npm run lint` | 0 problems |
| Frontend build | `npm run build` | Succeeded |
| Dependency audit | `npm audit` | 0 known vulnerabilities after upgrades |
| Browser check | Playwright and Chrome against a stub API with sample data | 86 page loads (43 routes x desktop and phone widths): no page errors, no console errors, no horizontal overflow, no error screens |

Database tests cover: ledger and weighted cost, immutability, concurrent buyers, transfer approval, purchase receiving, checkout totals and idempotency, rollback of a failed line, webhook idempotency and amount check, failed payment, invalid transition, cancel-after-payment restock and refund, expired reservation with late payment, promotion limits and stacking, delivery then partial return and refund, balances equal ledger.

## NOT run
- Backend compilation and `mvn verify` (Maven Central was blocked). One integration test is written (permission enforcement) but has not run.
- Docker build and Compose startup (no Docker daemon).
- Any test of the browser talking to the real Java API: the screens were checked against a stub that mirrors the API shapes I read from the code, which can drift from reality.
- Live payment providers, email delivery, load or penetration testing, screen-reader testing, real-device testing.
- Accessibility: semantic labels, focus styles, skip link, reduced-motion support were built in; no audit tool was run.

Because the Java layer is unrun, treat the first `mvn verify` as the real test of the backend.
