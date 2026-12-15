#!/usr/bin/env sh
# Usage: scripts/backup.sh  -> backups/baraka-YYYYMMDD-HHMMSS.sql.gz (database only; uploads live in the "uploads" volume)
set -eu
mkdir -p backups
f="backups/baraka-$(date +%Y%m%d-%H%M%S).sql.gz"
docker compose exec -T postgres sh -c 'pg_dump -U "$POSTGRES_USER" "$POSTGRES_DB"' | gzip > "$f"
echo "Wrote $f"
