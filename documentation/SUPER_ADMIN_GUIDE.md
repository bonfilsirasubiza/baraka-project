# Super Admin guide
1. The first Super Admin is created at startup from BOOTSTRAP_ADMIN_EMAIL and BOOTSTRAP_ADMIN_PASSWORD, only if none exists. Afterwards **remove the password from the environment**. There is no default password.
2. Create a second Super Admin or a trusted Admin so you are never locked out, and keep the recovery path (database access) documented.
3. Roles are tables: the 13 built-in roles can be adjusted under Users and roles; create custom roles for special staff. Grant the least permission needed.
4. Sensitive actions (role and permission changes) require your password. TOTP two-factor is **not implemented** in this build.
5. Review the audit log weekly. Back up with scripts/backup.sh and test a restore.
