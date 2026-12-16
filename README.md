# BARAKA RWANDA: Electronics and Digital Services Platform

Online shop, counter sales (POS), inventory, delivery, promotions, digital-services assistance, support and finance for BARAKA SHOP, Rwanda.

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
- PostgreSQL 16 database `baraka`. Use the standard PostgreSQL 16 build (or the Docker image `postgres:16`) with `pg_trgm` enabled. The extension ships with PostgreSQL 16 (package `postgresql-contrib` on some systems). Minimal or custom builds without `pg_trgm` make search and inventory queries fail, so do not use them for development. The backend falls back to a simple text match when `pg_trgm` is missing, but the SQL migration `V1` needs it to create the search index.
- Backend: `cd backend && mvn spring-boot:run` with env vars from `.env.example` and `SPRING_PROFILES_ACTIVE=dev`.
- Frontend: `cd frontend && npm ci && npm run dev` (proxies /api to localhost:8080).

### CORS per environment
`CORS_ORIGINS` is a comma-separated list of exact website origins. The `dev` profile defaults to `http://localhost:5173,http://localhost:3000` (the Vite dev server). Production has **no default**: set `CORS_ORIGINS` to your real HTTPS origins (for example `https://baraka.rw,https://www.baraka.rw`). The backend refuses to start if the list is empty, and wildcards (`*`) or paths are rejected. See `.env.example`.

### Sign-in token lifetime
Access tokens are stateless JWTs and expire after **15 minutes** (900 seconds, `JwtService`). The browser renews them with the HttpOnly refresh cookie. Signing out clears the cookie; an access token that was already issued stays valid until it expires, so keep the lifetime short and use HTTPS (`COOKIE_SECURE=true`).

## Checks you can run without Maven or Docker
`scripts/verify.sh` (needs PostgreSQL and Node): database tests, SQL statement validation, frontend lint, tests and build.

## What is not included
Live MTN MoMo / Airtel Money / card payments, SMS, maps, TOTP two-factor, Kinyarwanda and French text, product variants, loyalty program. See PROGRESS.md for the full list and the reason for each.
