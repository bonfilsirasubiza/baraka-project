# Troubleshooting
- **Backend fails to compile**: expected possible, it was never compiled. Run `mvn -f backend/pom.xml verify`, fix reported errors, and tell the maintainers; SQL was validated separately so errors should be Java-level.
- **Backend exits: JWT_SECRET**: must be 32+ characters. **PAYMENTS_WEBHOOK_SECRET** 16+ if payments enabled.
- **Cannot sign in as admin**: check backend logs for "No Super Admin yet"; BOOTSTRAP password must be 12+ characters. It only creates an admin when none exists.
- **Browser shows "Cannot reach the server"**: backend not up, or CORS_ORIGINS does not match the address you use.
- **Signed out after refresh over http**: set COOKIE_SECURE=false for local http only.
- **Empty shop**: no demo data in production; add products under Manage, then Stock in.
- **Order stuck Pending**: payment not confirmed, or reservation expired (default 30 minutes).
- **Port in use**: change WEB_PORT.
