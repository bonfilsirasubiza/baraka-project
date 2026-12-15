# Audit report

No existing source code was provided, so this is a **self-review of what was built**, not an audit of a prior system. Reviewed against the master prompt's security rules.

## Rules checked
| Rule | Result |
|---|---|
| Secrets only in environment | Held. Secret scan of the ZIP is part of the packaging step (see final report). `.env.example` has empty values |
| No invented data in production | Held. Demo rows exist only under the `dev` profile, labelled DEMO; no fake analytics, customers or transactions |
| Never edit applied migrations | Held (first release) |
| No government passwords | No such field; notices shown; staff told never to ask |
| Payment never marked paid by the frontend | Held. Only a webhook, sandbox mode, or a permissioned staff action settles; amount checked |
| No card data stored | Held. No card fields exist |
| No hardcoded admin password | Held. Bootstrap from environment, only when no Super Admin exists |
| Tests not weakened | Held |
| Honest reporting | See PROGRESS.md and TEST_REPORT.md |

## Findings and residual risks
1. **Backend never compiled or run (high).** Largest risk. Expect compile errors and possibly runtime mapping or SQL-parameter-type errors that static checks cannot see.
2. In-memory rate limiter resets on restart and is per instance (medium).
3. No TOTP (medium for admin accounts). Mitigation: strong passwords, lockout, re-authentication for role changes.
4. Uploads not scanned for malware and not encrypted at rest (medium for the digital services center).
5. CSRF protection disabled by design (Bearer token plus SameSite=Strict refresh cookie); revisit if cookies are ever used for other API calls.
6. Cart prices in the browser are display-only; the server re-prices, so tampering cannot change what is charged.
7. Finance formulas are documented but not accountant-reviewed.
8. Dev profile loads demo data; make sure production leaves `SPRING_PROFILES_ACTIVE` empty.
9. No penetration test or dependency scan of the Java libraries (npm audit only).
