# Deployment guide
1. Server with Docker. Copy the project, `cp .env.example .env`, fill every value (see comments).
2. `docker compose up -d --build`. Flyway migrates the database on first start. Demo data loads only if `SPRING_PROFILES_ACTIVE=dev`; leave it empty in production.
3. Put HTTPS in front (Caddy or Nginx on the host forwarding to port 8081) and set `COOKIE_SECURE=true`, `PUBLIC_URL` and `CORS_ORIGINS` to your https address.
4. Sign in with the bootstrap admin, then remove BOOTSTRAP_ADMIN_PASSWORD from `.env` and `docker compose up -d`.
5. Email: set SMTP_* (verification and reset emails need it). Without SMTP, those emails are not delivered.
6. Payments: `PAYMENTS_MODE=disabled` makes online payment start return "not configured, contact the store" (staff can still record bank, cash and counter payments); `sandbox` simulates results for testing only. A live MTN MoMo, Airtel Money or card gateway requires implementing `PaymentGateway` for that provider with credentials from the provider, then pointing its webhook to `/api/v1/payments/webhooks/{provider}` with `PAYMENTS_WEBHOOK_SECRET`.
7. Backups: `scripts/backup.sh` daily; copy off-server; test `scripts/restore.sh`. Also back up the `uploads` volume.
8. Run one backend instance (rate limiting and reservation expiry job assume this).
