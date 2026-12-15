#!/usr/bin/env sh
# Runs every check that does not need Docker or Maven: database rules, SQL statements, frontend lint/tests/build.
# Needs a local PostgreSQL (DB_URL, default postgres:postgres@localhost) and Node 20+.
set -eu
cd "$(dirname "$0")/.."
pip install -q "psycopg[binary]"
python3 database/tests/test_database.py
python3 scripts/check_sql.py
(cd frontend && npm ci --silent && npm run lint && npm test && npm run build)
echo "All checks passed."
