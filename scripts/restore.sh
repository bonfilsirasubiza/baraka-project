#!/usr/bin/env sh
# Usage: scripts/restore.sh backups/file.sql.gz   WARNING: replaces the current database contents.
set -eu
[ $# -eq 1 ] || { echo "usage: $0 backup.sql.gz"; exit 1; }
printf 'This replaces all data in the database. Type YES to continue: '; read a; [ "$a" = YES ] || exit 1
docker compose stop backend
docker compose exec -T postgres sh -c 'psql -U "$POSTGRES_USER" -d postgres -c "DROP DATABASE IF EXISTS \"$POSTGRES_DB\" WITH (FORCE)" -c "CREATE DATABASE \"$POSTGRES_DB\""'
gunzip -c "$1" | docker compose exec -T postgres sh -c 'psql -U "$POSTGRES_USER" "$POSTGRES_DB"'
docker compose start backend
