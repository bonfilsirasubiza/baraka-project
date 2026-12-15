"""Generates database/erd/ERD.md (Mermaid) from the migrated schema. Usage: python scripts/gen_erd.py"""
import pathlib, uuid, psycopg
ROOT = pathlib.Path(__file__).resolve().parents[1]
BASE = "postgresql://postgres:postgres@localhost:5432/postgres"
name = "baraka_erd_" + uuid.uuid4().hex[:8]
with psycopg.connect(BASE, autocommit=True) as c: c.execute(f'CREATE DATABASE "{name}"')
try:
    with psycopg.connect(BASE.rsplit("/", 1)[0] + "/" + name, autocommit=True) as db:
        for f in sorted((ROOT / "database/migrations").glob("V*.sql"), key=lambda p: int(p.name[1:].split("__")[0])): db.execute(f.read_text())
        tables = [r[0] for r in db.execute("select table_name from information_schema.tables where table_schema='public' and table_type='BASE TABLE' and table_name not like 'flyway%' order by 1")]
        cols = db.execute("select table_name,column_name,data_type from information_schema.columns where table_schema='public' order by table_name,ordinal_position").fetchall()
        fks = db.execute("""select cl.relname, a.attname, cf.relname from pg_constraint k join pg_class cl on cl.oid=k.conrelid join pg_class cf on cf.oid=k.confrelid
            join pg_attribute a on a.attrelid=k.conrelid and a.attnum=k.conkey[1] where k.contype='f' and cl.relnamespace='public'::regnamespace order by 1,2""").fetchall()
        pks = {(r[0], r[1]) for r in db.execute("""select cl.relname, a.attname from pg_constraint k join pg_class cl on cl.oid=k.conrelid join pg_attribute a on a.attrelid=k.conrelid and a.attnum=any(k.conkey)
            where k.contype='p' and cl.relnamespace='public'::regnamespace""")}
        fkcols = {(a, b) for a, b, _ in fks}
finally:
    with psycopg.connect(BASE, autocommit=True) as c: c.execute(f'DROP DATABASE "{name}" WITH (FORCE)')
out = ["# Entity relationship diagram", "", f"Generated from the migrated schema by scripts/gen_erd.py ({len(tables)} tables). Render with any Mermaid viewer (GitHub, VS Code, mermaid.live).", "", "```mermaid", "erDiagram"]
for t, col, parent in fks: out.append(f"  {parent} ||--o{{ {t} : \"{col}\"")
for t in tables:
    out.append(f"  {t} {{")
    for tn, cn, dt in cols:
        if tn == t:
            key = " PK" if (tn, cn) in pks else (" FK" if (tn, cn) in fkcols else "")
            out.append(f"    {dt.replace(' ', '_')} {cn}{key}")
    out.append("  }")
out.append("```")
(ROOT / "database/erd/ERD.md").write_text("\n".join(out) + "\n")
print("tables:", len(tables), "relations:", len(fks))
