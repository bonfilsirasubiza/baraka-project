# BARAKA RWANDA: Electronics and Digital Services Platform

Online shop, counter sales (POS), inventory, delivery, promotions, digital-services assistance, support and finance for BARAKA SHOP (Mukuru, Rango, Huye District, Rwanda).

**Honest status first: read documentation/PROGRESS.md and TEST_REPORT.md.** The database layer and the React website were built and tested. The Spring Boot backend is fully written but **has never been compiled or run**, because the build environment could not reach Maven Central. Expect to fix compile errors on first build. Docker was also not available, so the Docker Compose stack was never started.

## Layout
| Folder | Contents |
|---|---|
| database/migrations | Flyway V1 schema (52 tables), V2 business rules (stock, orders, payments, refunds, delivery, finance as PostgreSQL functions and triggers), V3 reference data |
| database/seed-data | Demo data for development only (clearly marked DEMO) |
| database/tests | 16 business-rule tests against real PostgreSQL |
| database/erd | Generated ERD (Mermaid) |
| backend | Java 21, Spring Boot 3.3, JDBC, JWT |
| frontend | React 18, Vite, Tailwind, TanStack Query |
| documentation | Guides, API, security, audit and test reports |
| deployment, scripts | Docker, backup/restore, verification |

## Run it (Docker)
1. `cp .env.example .env`; set POSTGRES_PASSWORD, JWT_SECRET (`openssl rand -base64 48`), BOOTSTRAP_ADMIN_EMAIL and BOOTSTRAP_ADMIN_PASSWORD (12+ characters). Add `SPRING_PROFILES_ACTIVE=dev` to load demo products.
2. `docker compose up --build`
3. Open http://localhost:8081 and sign in with the bootstrap email and password. That creates the first Super Admin. Then remove BOOTSTRAP_ADMIN_PASSWORD from `.env`.

## Run it (development, no Docker)
- PostgreSQL 16 database `baraka`; backend: `cd backend && mvn spring-boot:run` with env vars from `.env.example` and `SPRING_PROFILES_ACTIVE=dev`.
- Frontend: `cd frontend && npm ci && npm run dev` (proxies /api to localhost:8080).

## Checks you can run without Maven or Docker
`scripts/verify.sh` (needs PostgreSQL and Node): database tests, SQL statement validation, frontend lint, tests and build.

## What is not included
Live MTN MoMo / Airtel Money / card payments, SMS, maps, TOTP two-factor, Kinyarwanda and French text, product variants, loyalty program. See PROGRESS.md for the full list and the reason for each.
